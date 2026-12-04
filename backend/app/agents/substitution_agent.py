from __future__ import annotations

import json
from datetime import date
from typing import Any, TypedDict

from langgraph.graph import END, START, StateGraph

from app.agents.tools import query_faculty_timetable_and_substitutes
from app.db.repository import get_repository
from app.services.llm import generate_substitution_summary


class SubstitutionState(TypedDict, total=False):
    faculty_id: str
    day_of_week: str
    leave_date: str
    context: dict[str, Any]
    substitutions: list[dict[str, Any]]
    reasoning_trace: list[str]
    confidence_score: float
    summary: str
    staged_approval: dict[str, Any] | None


def _detect_affected_periods_node(state: SubstitutionState) -> SubstitutionState:
    raw = query_faculty_timetable_and_substitutes.invoke({
        "faculty_id": state["faculty_id"],
        "day_of_week": state.get("day_of_week", ""),
    })
    ctx = json.loads(raw)
    return {
        "context": ctx,
        "day_of_week": ctx["day_of_week"],
    }


def _match_substitutes_node(state: SubstitutionState) -> SubstitutionState:
    ctx = state["context"]
    leave_fac = ctx["leave_faculty"]
    affected = ctx.get("affected_slots", [])
    candidates = ctx.get("candidate_faculty", [])
    day = ctx["day_of_week"]

    trace: list[str] = [
        f"Evaluated {leave_fac['full_name']} ({leave_fac['department']}) schedule for {day}: found {len(affected)} impacted period(s)."
    ]
    plan: list[dict[str, Any]] = []
    # Track dynamic assigned load across periods in this batch
    added_load: dict[str, int] = {c["id"]: 0 for c in candidates}
    added_periods: dict[str, set[int]] = {c["id"]: set() for c in candidates}

    for slot in affected:
        period = int(slot["period_number"])
        course_code = slot["course_code"]

        scored: list[tuple[int, dict[str, Any]]] = []
        for cand in candidates:
            if cand.get("is_on_leave"):
                continue
            busy = set(cand.get("busy_periods", [])) | added_periods[cand["id"]]
            if period in busy:
                continue
            projected_load = int(cand["current_daily_periods"]) + added_load[cand["id"]] + 1
            if projected_load > int(cand["max_daily_periods"]):
                continue
            qualified = course_code in cand.get("subjects_qualified", [])
            # Rank: qualified first, then lower current load
            rank_score = (100 if qualified else 20) - projected_load * 5
            scored.append((rank_score, cand))

        scored.sort(key=lambda x: x[0], reverse=True)
        if scored:
            chosen = scored[0][1]
            added_load[chosen["id"]] += 1
            added_periods[chosen["id"]].add(period)
            is_qualified = course_code in chosen.get("subjects_qualified", [])
            rationale = (
                f"Period {period} ({slot['start_time']}-{slot['end_time']}, {course_code} {slot['room']}): "
                f"Assigned {chosen['full_name']} — {'subject-qualified' if is_qualified else 'same-department'}, "
                f"free in Period {period}, daily load {chosen['current_daily_periods'] + added_load[chosen['id']]}/{chosen['max_daily_periods']}."
            )
            trace.append(rationale)
            plan.append({
                "timetable_id": slot["id"],
                "course_id": slot["course_id"],
                "course_code": course_code,
                "course_title": slot["course_title"],
                "day_of_week": day,
                "period_number": period,
                "start_time": slot["start_time"],
                "end_time": slot["end_time"],
                "room": slot["room"],
                "original_faculty_id": leave_fac["id"],
                "original_faculty_name": leave_fac["full_name"],
                "substitute_faculty_id": chosen["id"],
                "substitute_faculty_name": chosen["full_name"],
                "is_subject_qualified": is_qualified,
            })
        else:
            trace.append(
                f"Period {period} ({course_code}): No free candidate within max_daily_periods limit; manual admin override needed."
            )

    summary = generate_substitution_summary(leave_fac["full_name"], day, plan)
    confidence = 0.94 if plan and len(plan) == len(affected) else (0.78 if plan else 0.55)
    return {
        "substitutions": plan,
        "reasoning_trace": trace,
        "confidence_score": confidence,
        "summary": summary,
    }


def _stage_substitution_approval_node(state: SubstitutionState) -> SubstitutionState:
    plan = state.get("substitutions", [])
    if not plan:
        return {"staged_approval": None}

    repo = get_repository()
    leave_fac = state["context"]["leave_faculty"]
    day = state["day_of_week"]
    leave_date = state.get("leave_date") or date.today().isoformat()

    approval = repo.create_agent_approval(
        agent_type="SUBSTITUTION_AGENT",
        category="SMART_SUBSTITUTION",
        title=f"Smart Substitution Plan: {leave_fac['full_name']} ({day} — {len(plan)} Period{'s' if len(plan) != 1 else ''})",
        target_role="ADMIN",
        faculty_id=leave_fac["id"],
        reasoning_trace=state.get("reasoning_trace", []),
        confidence_score=state.get("confidence_score", 0.93),
        payload={
            "day_of_week": day,
            "leave_date": leave_date,
            "leave_faculty_id": leave_fac["id"],
            "leave_faculty_name": leave_fac["full_name"],
            "substitutions": plan,
        },
        draft_message_en=state.get("summary", ""),
        draft_message_local=state.get("summary", ""),
        target_language="en",
        stage_parent_comm=False,
    )
    return {"staged_approval": approval}


def _build_substitution_graph():
    graph = StateGraph(SubstitutionState)
    graph.add_node("detect_periods", _detect_affected_periods_node)
    graph.add_node("match_substitutes", _match_substitutes_node)
    graph.add_node("stage_approval", _stage_substitution_approval_node)

    graph.add_edge(START, "detect_periods")
    graph.add_edge("detect_periods", "match_substitutes")
    graph.add_edge("match_substitutes", "stage_approval")
    graph.add_edge("stage_approval", END)
    return graph.compile()


_SUBSTITUTION_GRAPH = _build_substitution_graph()


def run_substitution_agent(
    faculty_id: str | None = None,
    day_of_week: str | None = None,
    leave_date: str | None = None,
) -> dict[str, Any]:
    repo = get_repository()
    target_faculty_ids: list[str] = []
    if faculty_id:
        target_faculty_ids.append(faculty_id)
    else:
        for f in repo.list_faculty():
            if f.get("is_on_leave"):
                target_faculty_ids.append(f["id"])

    results: list[dict[str, Any]] = []
    for fid in target_faculty_ids:
        res = _SUBSTITUTION_GRAPH.invoke({
            "faculty_id": fid,
            "day_of_week": day_of_week or "",
            "leave_date": leave_date or date.today().isoformat(),
        })
        results.append({
            "faculty_id": fid,
            "day_of_week": res.get("day_of_week"),
            "substitutions": res.get("substitutions", []),
            "reasoning_trace": res.get("reasoning_trace", []),
            "staged_approval": res.get("staged_approval"),
        })

    return {
        "checked_faculty_count": len(target_faculty_ids),
        "plans": results,
    }

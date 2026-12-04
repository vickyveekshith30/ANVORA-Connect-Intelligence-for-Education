from __future__ import annotations

import json
from typing import Any, TypedDict

from langgraph.graph import END, START, StateGraph

from app.agents.tools import fetch_all_students_for_digest, fetch_student_academic_telemetry
from app.db.repository import get_repository
from app.services.llm import generate_bilingual_intervention_draft, generate_bilingual_monthly_digest


class InterventionState(TypedDict, total=False):
    student_id: str
    trigger_reason: str
    course_id: str | None
    target_role: str
    telemetry: dict[str, Any]
    should_stage: bool
    risk_level: str
    signals: list[str]
    reasoning_trace: list[str]
    confidence_score: float
    primary_course_code: str
    primary_faculty_name: str
    primary_faculty_id: str | None
    primary_faculty_user_id: str | None
    draft_en: str
    draft_local: str
    llm_mode: str
    staged_approval: dict[str, Any] | None


def _gather_telemetry_node(state: InterventionState) -> InterventionState:
    raw = fetch_student_academic_telemetry.invoke({"student_id": state["student_id"]})
    telemetry = json.loads(raw)
    return {"telemetry": telemetry}


def _evaluate_risk_node(state: InterventionState) -> InterventionState:
    telemetry = state["telemetry"]
    student = telemetry["student"]
    enrollments = telemetry.get("enrollments", [])
    behaviors = telemetry.get("behavior_logs", [])
    max_streak = int(telemetry.get("max_consecutive_absences", 0))

    signals: list[str] = []
    trace: list[str] = []
    risk_points = 0

    focus_course = enrollments[0] if enrollments else None
    if state.get("course_id"):
        for enr in enrollments:
            if enr["course_id"] == state["course_id"]:
                focus_course = enr
                break

    for enr in enrollments:
        att = float(enr.get("attendance_pct", 100.0))
        streak = int(enr.get("consecutive_absences", 0))
        score = float(enr.get("internal_score", 0.0))
        code = enr.get("course_code", "Course")

        if att < 75.0:
            signals.append(f"{code} attendance at {att:.1f}% (< 75% threshold)")
            trace.append(f"Detected {code} ({enr['course_title']}) attendance at {att:.1f}% (below 75% institutional minimum).")
            risk_points += 2
            focus_course = enr
        if streak >= 3:
            signals.append(f"{streak} consecutive absences in {code}")
            trace.append(f"Identified {streak} consecutive ABSENT sessions in {code}.")
            risk_points += 2
            focus_course = enr
        if 0 < score < 50.0:
            signals.append(f"Low internal/lab performance ({score:.1f}%) in {code}")
            trace.append(f"Observed sharp grade drop / low internal score ({score:.1f}%) in {code}.")
            risk_points += 2
            if not focus_course:
                focus_course = enr

    concern_logs = [b for b in behaviors if b.get("sentiment") == "CONCERN"]
    if concern_logs:
        latest = concern_logs[0]
        signals.append(f"Faculty CONCERN remark: {latest.get('category')}")
        trace.append(f"Flagged CONCERN behavior log by {latest.get('logged_by_name')}: \"{latest.get('note')[:110]}\"")
        risk_points += 2

    if state.get("trigger_reason") == "GRADE_DROP" and not any("grade" in s.lower() for s in signals):
        signals.append("Recent assessment grade drop detected")
        trace.append("Triggered on assessment grading webhook showing performance drop.")
        risk_points += 2

    if risk_points >= 5:
        risk_level = "CRITICAL"
    elif risk_points >= 3:
        risk_level = "HIGH"
    elif risk_points >= 1:
        risk_level = "MEDIUM"
    else:
        risk_level = "LOW"

    should_stage = risk_points >= 2 or state.get("trigger_reason") == "MANUAL_TRIGGER"
    if not should_stage:
        trace.append("All attendance, grade, and behavior signals within healthy institutional thresholds.")

    lang = student.get("preferred_language", "en")
    trace.append(f"Selected preferred parent communication language '{lang}' for bilingual HITL staging.")
    confidence = min(0.98, 0.82 + (0.03 * min(risk_points, 5)))

    return {
        "should_stage": should_stage,
        "risk_level": risk_level,
        "signals": signals,
        "reasoning_trace": trace,
        "confidence_score": round(confidence, 3),
        "primary_course_code": focus_course.get("course_code", "CSE") if focus_course else "CSE",
        "primary_faculty_name": focus_course.get("faculty_name", "Faculty Mentor") if focus_course else "Faculty Mentor",
        "primary_faculty_id": focus_course.get("faculty_id") if focus_course else None,
        "primary_faculty_user_id": focus_course.get("faculty_user_id") if focus_course else None,
    }


def _draft_bilingual_node(state: InterventionState) -> InterventionState:
    if not state.get("should_stage"):
        return {"draft_en": "", "draft_local": "", "llm_mode": "skipped"}

    student = state["telemetry"]["student"]
    course_summary = f"Course focus: {state.get('primary_course_code', 'CSE Core')}."
    draft = generate_bilingual_intervention_draft(
        student_name=student["full_name"],
        usn=student["usn"],
        parent_name=student["parent_name"],
        preferred_language=student.get("preferred_language", "en"),
        risk_level=state.get("risk_level", "HIGH"),
        signals=state.get("signals", []),
        course_summary=course_summary,
        faculty_name=state.get("primary_faculty_name", "Faculty Advisor"),
    )
    return {
        "draft_en": draft["message_en"],
        "draft_local": draft["message_local"],
        "llm_mode": draft["mode"],
    }


def _stage_approval_node(state: InterventionState) -> InterventionState:
    if not state.get("should_stage"):
        return {"staged_approval": None}

    repo = get_repository()
    student = state["telemetry"]["student"]
    lang = student.get("preferred_language", "en")
    target_role = state.get("target_role", "ADMIN")
    assigned_user = state.get("primary_faculty_user_id") if target_role == "FACULTY" else None

    title = (
        f"Early Intervention Alert: {student['full_name']} "
        f"({state.get('primary_course_code', 'CSE')} — {state.get('risk_level')} Risk)"
    )
    approval = repo.create_agent_approval(
        agent_type="INTERVENTION_AGENT",
        category="INTERVENTION_ALERT",
        title=title,
        target_role=target_role,
        assigned_to_user_id=assigned_user,
        student_id=student["id"],
        faculty_id=state.get("primary_faculty_id"),
        course_id=state.get("course_id"),
        reasoning_trace=state.get("reasoning_trace", []),
        confidence_score=state.get("confidence_score", 0.92),
        payload={
            "risk_level": state.get("risk_level"),
            "signals": state.get("signals", []),
            "trigger_reason": state.get("trigger_reason"),
            "llm_mode": state.get("llm_mode"),
            "course_code": state.get("primary_course_code"),
        },
        draft_message_en=state.get("draft_en", ""),
        draft_message_local=state.get("draft_local", ""),
        target_language=lang,
        stage_parent_comm=True,
        comm_type="INTERVENTION_ALERT",
    )
    return {"staged_approval": approval}


def _build_intervention_graph():
    graph = StateGraph(InterventionState)
    graph.add_node("gather_telemetry", _gather_telemetry_node)
    graph.add_node("evaluate_risk", _evaluate_risk_node)
    graph.add_node("draft_bilingual", _draft_bilingual_node)
    graph.add_node("stage_approval", _stage_approval_node)

    graph.add_edge(START, "gather_telemetry")
    graph.add_edge("gather_telemetry", "evaluate_risk")
    graph.add_edge("evaluate_risk", "draft_bilingual")
    graph.add_edge("draft_bilingual", "stage_approval")
    graph.add_edge("stage_approval", END)
    return graph.compile()


_INTERVENTION_GRAPH = _build_intervention_graph()


def run_intervention_agent(
    student_id: str,
    trigger_reason: str = "MANUAL_TRIGGER",
    course_id: str | None = None,
    target_role: str = "ADMIN",
) -> dict[str, Any]:
    result = _INTERVENTION_GRAPH.invoke({
        "student_id": student_id,
        "trigger_reason": trigger_reason,
        "course_id": course_id,
        "target_role": target_role,
    })
    return {
        "student_id": student_id,
        "should_stage": result.get("should_stage", False),
        "risk_level": result.get("risk_level", "LOW"),
        "signals": result.get("signals", []),
        "reasoning_trace": result.get("reasoning_trace", []),
        "staged_approval": result.get("staged_approval"),
    }


def run_monthly_digest_agent() -> dict[str, Any]:
    repo = get_repository()
    students = json.loads(fetch_all_students_for_digest.invoke({}))
    staged_list: list[dict[str, Any]] = []

    for st in students:
        telemetry = json.loads(fetch_student_academic_telemetry.invoke({"student_id": st["id"]}))
        student = telemetry["student"]
        enrollments = telemetry.get("enrollments", [])
        behaviors = telemetry.get("behavior_logs", [])

        avg_att = round(sum(float(e["attendance_pct"]) for e in enrollments) / max(len(enrollments), 1), 1)
        avg_comp = round(sum(float(e["completion_pct"]) for e in enrollments) / max(len(enrollments), 1), 1)
        gpa = float(student.get("gpa", 0.0))

        if behaviors:
            b_summary = "; ".join(f"[{b['sentiment']}] {b['note'][:80]}" for b in behaviors[:2])
        else:
            b_summary = "Steady participation across enrolled Semester 5 subjects."

        lang = student.get("preferred_language", "en")
        draft = generate_bilingual_monthly_digest(
            student_name=student["full_name"],
            usn=student["usn"],
            parent_name=student["parent_name"],
            preferred_language=lang,
            avg_attendance=avg_att,
            avg_completion=avg_comp,
            gpa=gpa,
            behavior_highlights=b_summary,
        )

        trace = [
            f"Compiled monthly attendance average across {len(enrollments)} courses: {avg_att}%.",
            f"Aggregated assignment completion rate: {avg_comp}% (GPA {gpa:.2f}).",
            f"Included {len(behaviors)} recent faculty behavioral observations.",
            f"Prepared bilingual ({lang}) monthly parent digest for HITL approval.",
        ]
        approval = repo.create_agent_approval(
            agent_type="INTERVENTION_AGENT",
            category="MONTHLY_DIGEST",
            title=f"Monthly Holistic Parent Digest: {student['full_name']} ({student['usn']})",
            target_role="ADMIN",
            student_id=student["id"],
            reasoning_trace=trace,
            confidence_score=0.96,
            payload={
                "avg_attendance_pct": avg_att,
                "avg_completion_pct": avg_comp,
                "gpa": gpa,
                "risk_level": student.get("risk_level", "LOW"),
                "llm_mode": draft["mode"],
            },
            draft_message_en=draft["message_en"],
            draft_message_local=draft["message_local"],
            target_language=lang,
            stage_parent_comm=True,
            comm_type="MONTHLY_DIGEST",
        )
        staged_list.append(approval)

    return {
        "processed_students": len(students),
        "staged_digests": len(staged_list),
        "approvals": staged_list,
    }

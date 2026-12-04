from __future__ import annotations

import json
from typing import Any, TypedDict

from langgraph.graph import END, START, StateGraph

from app.agents.tools import dispatch_student_deadline_nudge, scan_48h_urgent_deadlines
from app.db.repository import get_repository


class DeadlineSweepState(TypedDict, total=False):
    hours_window: int
    urgent_assignments: list[dict[str, Any]]
    flagged_assignments: list[dict[str, Any]]
    nudges_sent: int
    staged_approvals: list[dict[str, Any]]


def _scan_deadlines_node(state: DeadlineSweepState) -> DeadlineSweepState:
    hours = state.get("hours_window", 48)
    raw = scan_48h_urgent_deadlines.invoke({"hours": hours})
    items = json.loads(raw)
    return {"urgent_assignments": items}


def _flag_and_nudge_node(state: DeadlineSweepState) -> DeadlineSweepState:
    repo = get_repository()
    items = state.get("urgent_assignments", [])
    flagged: list[dict[str, Any]] = []
    approvals: list[dict[str, Any]] = []
    nudges_sent = 0

    for item in items:
        completion_pct = float(item.get("completion_pct", 100.0))
        if completion_pct < 50.0:
            flagged.append(item)
            pending_students = item.get("pending_students", [])
            for ps in pending_students:
                dispatch_student_deadline_nudge.invoke({
                    "user_id": ps["user_id"],
                    "title": f"48h Deadline Alert ({item['course_code']}): {item['title']}",
                    "message": f"Only {item['hours_left']}h left! Class completion is {completion_pct}%. Submit now.",
                    "link_url": f"/student?tab=courses&course={item['course_id']}",
                })
                nudges_sent += 1

            trace = [
                f"Scanned assignment '{item['title']}' in {item['course_code']} ({item['course_title']}).",
                f"Due in {item['hours_left']} hours (within 48h escalation threshold).",
                f"Class completion is {completion_pct}% ({item['completed_count']}/{item['total_students']} submitted — below 50% threshold).",
                f"Dispatched {len(pending_students)} in-app student nudge notifications and staged faculty alert.",
            ]
            # Stage summary alert for faculty/admin visibility
            appr = repo.create_agent_approval(
                agent_type="DEADLINE_AGENT",
                category="DEADLINE_ALERT",
                title=f"48h Low-Completion Alert: {item['course_code']} — {item['title']} ({completion_pct}%)",
                target_role="ADMIN",
                faculty_id=item.get("faculty_id"),
                course_id=item.get("course_id"),
                reasoning_trace=trace,
                confidence_score=0.91,
                payload={
                    "assignment_id": item["id"],
                    "course_code": item["course_code"],
                    "hours_left": item["hours_left"],
                    "completion_pct": completion_pct,
                    "pending_count": len(pending_students),
                },
                draft_message_en=(
                    f"Heads up: '{item['title']}' ({item['course_code']}) is due in {item['hours_left']} hours "
                    f"with only {completion_pct}% class completion ({item['completed_count']}/{item['total_students']}). "
                    "Automated student nudges have been delivered."
                ),
                draft_message_local=(
                    f"ಗಮನಿಸಿ: '{item['title']}' ({item['course_code']}) ಸಲ್ಲಿಕೆಗೆ {item['hours_left']} ಗಂಟೆ ಮಾತ್ರ ಬಾಕಿ ಇದ್ದು, "
                    f"ಕೇವಲ {completion_pct}% ವಿದ್ಯಾರ್ಥಿಗಳು ಸಲ್ಲಿಸಿದ್ದಾರೆ."
                ),
                target_language="kn",
                stage_parent_comm=False,
            )
            approvals.append(appr)

    return {
        "flagged_assignments": flagged,
        "nudges_sent": nudges_sent,
        "staged_approvals": approvals,
    }


def _build_deadline_graph():
    graph = StateGraph(DeadlineSweepState)
    graph.add_node("scan_deadlines", _scan_deadlines_node)
    graph.add_node("flag_and_nudge", _flag_and_nudge_node)
    graph.add_edge(START, "scan_deadlines")
    graph.add_edge("scan_deadlines", "flag_and_nudge")
    graph.add_edge("flag_and_nudge", END)
    return graph.compile()


_DEADLINE_GRAPH = _build_deadline_graph()


def run_deadline_sweep_agent(hours_window: int = 48) -> dict[str, Any]:
    res = _DEADLINE_GRAPH.invoke({"hours_window": hours_window})
    return {
        "hours_window": hours_window,
        "scanned_urgent_count": len(res.get("urgent_assignments", [])),
        "flagged_below_50pct_count": len(res.get("flagged_assignments", [])),
        "student_nudges_sent": res.get("nudges_sent", 0),
        "staged_approvals": res.get("staged_approvals", []),
    }


def sync_on_assignment_posted(assignment_result: dict[str, Any]) -> dict[str, Any]:
    """Run immediate 48h check right after Academic Sync creates events & initializes submissions."""
    sweep = run_deadline_sweep_agent(hours_window=48)
    return {
        "calendar_event_id": assignment_result.get("event_id"),
        "enrolled_students_synced": assignment_result.get("enrolled_students_synced", 0),
        "deadline_sweep": sweep,
    }

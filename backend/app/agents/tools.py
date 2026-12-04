from __future__ import annotations

import json
from typing import Any

from langchain_core.tools import tool

from app.db.repository import get_repository


@tool
def fetch_student_academic_telemetry(student_id: str) -> str:
    """Fetch complete attendance, assignment grades, consecutive absence streaks, and behavior logs for a student."""
    repo = get_repository()
    data = repo.get_student_telemetry(student_id)
    return json.dumps(data, default=str)


@tool
def fetch_all_students_for_digest() -> str:
    """List all active students with summary attendance and completion metrics for monthly digest generation."""
    repo = get_repository()
    return json.dumps(repo.list_students(), default=str)


@tool
def query_faculty_timetable_and_substitutes(faculty_id: str, day_of_week: str = "") -> str:
    """Fetch affected timetable periods for a faculty member on leave and eligible same-department free faculty."""
    repo = get_repository()
    data = repo.get_faculty_timetable_and_candidates(faculty_id, day_of_week or None)
    return json.dumps(data, default=str)


@tool
def scan_48h_urgent_deadlines(hours: int = 48) -> str:
    """Scan all published assignments due within the specified hours window and compute completion percentages."""
    repo = get_repository()
    items = repo.get_assignments_due_within(hours=hours)
    return json.dumps(items, default=str)


@tool
def dispatch_student_deadline_nudge(user_id: str, title: str, message: str, link_url: str) -> str:
    """Create an actionable notification nudge for a student regarding an approaching assignment deadline."""
    repo = get_repository()
    res = repo.create_notification(
        user_id=user_id,
        title=title,
        message=message,
        category="DEADLINE_NUDGE",
        link_url=link_url,
    )
    return json.dumps(res, default=str)

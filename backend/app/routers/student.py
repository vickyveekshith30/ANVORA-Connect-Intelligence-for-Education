from __future__ import annotations

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.db.repository import get_repository
from app.models.schemas import SubmissionRequest
from app.services.auth import require_roles

router = APIRouter(prefix="/api/v1/student", tags=["Student Portal"])


def _get_student_context(claims: dict) -> dict:
    repo = get_repository()
    student = repo.get_student_by_user_id(claims["sub"])
    if not student:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student record not found")
    return student


@router.get("/dashboard")
def student_dashboard(claims: dict = Depends(require_roles("STUDENT"))):
    repo = get_repository()
    student = _get_student_context(claims)
    return repo.get_student_dashboard(student["id"])


@router.get("/courses")
def student_courses(claims: dict = Depends(require_roles("STUDENT"))):
    repo = get_repository()
    student = _get_student_context(claims)
    return {"courses": repo.get_student_courses_detail(student["id"])}


@router.get("/courses/{course_id}")
def student_course_detail(course_id: str, claims: dict = Depends(require_roles("STUDENT"))):
    repo = get_repository()
    student = _get_student_context(claims)
    items = repo.get_student_courses_detail(student["id"], course_id=course_id)
    if not items:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Enrolled course not found")
    return {"course": items[0]}


@router.post("/assignments/{assignment_id}/submit")
def submit_assignment(
    assignment_id: str,
    body: SubmissionRequest,
    claims: dict = Depends(require_roles("STUDENT")),
):
    repo = get_repository()
    student = _get_student_context(claims)
    try:
        return repo.submit_student_assignment(
            student_id=student["id"],
            assignment_id=assignment_id,
            submission_url=body.submission_url,
            notes=body.notes,
        )
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.get("/calendar")
def student_calendar(claims: dict = Depends(require_roles("STUDENT"))):
    repo = get_repository()
    student = _get_student_context(claims)
    return {"events": repo.get_student_calendar(student["id"])}


@router.get("/timetable")
def student_timetable(
    day_of_week: Optional[str] = Query(default=None),
    claims: dict = Depends(require_roles("STUDENT")),
):
    repo = get_repository()
    student = _get_student_context(claims)
    return {"slots": repo.get_student_timetable(student["id"], day_of_week=day_of_week)}


@router.get("/grades-attendance")
def student_grades_and_attendance(claims: dict = Depends(require_roles("STUDENT"))):
    repo = get_repository()
    student = _get_student_context(claims)
    return repo.get_student_grades_and_attendance(student["id"])


@router.get("/notifications")
def student_notifications(claims: dict = Depends(require_roles("STUDENT"))):
    repo = get_repository()
    return {"notifications": repo.get_notifications(claims["sub"])}


@router.post("/notifications/{notification_id}/read")
def mark_notification_read(notification_id: str, claims: dict = Depends(require_roles("STUDENT"))):
    repo = get_repository()
    target = None if notification_id == "all" else notification_id
    updated = repo.mark_notification_read(claims["sub"], target)
    return {"marked_read": updated}

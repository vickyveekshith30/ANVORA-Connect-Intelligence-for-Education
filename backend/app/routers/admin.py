from __future__ import annotations

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.agents.substitution_agent import run_substitution_agent
from app.db.repository import get_repository
from app.models.schemas import (
    CreateCourseRequest,
    CreateEventRequest,
    CreateFacultyRequest,
    CreateStudentRequest,
    LeaveStatusRequest,
    UpsertTimetableRequest,
)
from app.services.auth import require_roles

router = APIRouter(prefix="/api/v1/admin", tags=["Admin Control Center"])


@router.get("/overview")
def admin_overview(claims: dict = Depends(require_roles("ADMIN"))):
    repo = get_repository()
    return repo.get_admin_overview()


@router.get("/students")
def list_students(claims: dict = Depends(require_roles("ADMIN"))):
    return {"students": get_repository().list_students()}


@router.post("/students")
def create_student(body: CreateStudentRequest, claims: dict = Depends(require_roles("ADMIN"))):
    try:
        return {"student": get_repository().create_student(body.model_dump())}
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.get("/faculty")
def list_faculty(claims: dict = Depends(require_roles("ADMIN"))):
    return {"faculty": get_repository().list_faculty()}


@router.post("/faculty")
def create_faculty(body: CreateFacultyRequest, claims: dict = Depends(require_roles("ADMIN"))):
    try:
        return {"faculty": get_repository().create_faculty(body.model_dump())}
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/faculty/{faculty_id}/leave")
def admin_set_faculty_leave(
    faculty_id: str,
    body: LeaveStatusRequest,
    claims: dict = Depends(require_roles("ADMIN")),
):
    repo = get_repository()
    updated = repo.set_faculty_leave(faculty_id, body.is_on_leave, body.leave_date)
    sub_res = None
    if body.is_on_leave:
        sub_res = run_substitution_agent(
            faculty_id=faculty_id,
            day_of_week=body.day_of_week,
            leave_date=body.leave_date,
        )
    return {"faculty": updated, "substitution_agent": sub_res}


@router.get("/courses")
def list_courses(claims: dict = Depends(require_roles("ADMIN"))):
    return {"courses": get_repository().list_courses()}


@router.post("/courses")
def create_course(body: CreateCourseRequest, claims: dict = Depends(require_roles("ADMIN"))):
    try:
        return {"course": get_repository().create_course(body.model_dump())}
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.get("/timetable")
def list_timetable(
    semester: Optional[int] = Query(default=None),
    section: Optional[str] = Query(default=None),
    day_of_week: Optional[str] = Query(default=None),
    claims: dict = Depends(require_roles("ADMIN")),
):
    return {"slots": get_repository().list_timetable(semester=semester, section=section, day_of_week=day_of_week)}


@router.post("/timetable")
def upsert_timetable(body: UpsertTimetableRequest, claims: dict = Depends(require_roles("ADMIN"))):
    return {"slot": get_repository().upsert_timetable(body.model_dump())}


@router.post("/timetable/conflict-check")
def run_conflict_check(
    day_of_week: Optional[str] = Query(default=None),
    claims: dict = Depends(require_roles("ADMIN")),
):
    return run_substitution_agent(day_of_week=day_of_week)


@router.get("/events")
def list_events(claims: dict = Depends(require_roles("ADMIN"))):
    return {"events": get_repository().list_events()}


@router.post("/events")
def create_event(body: CreateEventRequest, claims: dict = Depends(require_roles("ADMIN"))):
    return {"event": get_repository().create_event(body.model_dump(), created_by=claims["sub"])}


@router.get("/parent-communications")
def list_parent_comms(claims: dict = Depends(require_roles("ADMIN"))):
    return {"communications": get_repository().list_parent_communications()}


@router.get("/audit-logs")
def list_audit_logs(limit: int = 50, claims: dict = Depends(require_roles("ADMIN"))):
    return {"audit_logs": get_repository().list_audit_logs(limit=limit)}


@router.post("/reset-demo")
def reset_demo(claims: dict = Depends(require_roles("ADMIN"))):
    get_repository().reset_demo_db()
    return {"status": "ok", "message": "Demo database restored to initial seed state."}

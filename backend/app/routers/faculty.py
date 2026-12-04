from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.agents.academic_sync_agent import sync_on_assignment_posted
from app.agents.intervention_agent import run_intervention_agent
from app.agents.substitution_agent import run_substitution_agent
from app.db.repository import get_repository
from app.models.schemas import (
    BehaviorLogRequest,
    BulkAttendanceRequest,
    GradeSubmissionRequest,
    LeaveStatusRequest,
    PostAssignmentRequest,
    PostMaterialRequest,
)
from app.services.auth import require_roles

router = APIRouter(prefix="/api/v1/faculty", tags=["Faculty Portal"])


def _get_faculty_context(claims: dict) -> dict:
    repo = get_repository()
    fac = repo.get_faculty_by_user_id(claims["sub"])
    if not fac:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Faculty profile not found")
    return fac


@router.get("/dashboard")
def faculty_dashboard(claims: dict = Depends(require_roles("FACULTY"))):
    repo = get_repository()
    fac = _get_faculty_context(claims)
    return repo.get_faculty_dashboard(fac["id"])


@router.get("/classes/{course_id}")
def faculty_class_detail(course_id: str, claims: dict = Depends(require_roles("FACULTY"))):
    repo = get_repository()
    fac = _get_faculty_context(claims)
    try:
        return repo.get_faculty_class_detail(fac["id"], course_id)
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


@router.post("/leave-status")
def toggle_leave_status(body: LeaveStatusRequest, claims: dict = Depends(require_roles("FACULTY"))):
    repo = get_repository()
    fac = _get_faculty_context(claims)
    updated_fac = repo.set_faculty_leave(fac["id"], body.is_on_leave, body.leave_date)
    agent_result = None
    if body.is_on_leave:
        agent_result = run_substitution_agent(
            faculty_id=fac["id"],
            day_of_week=body.day_of_week,
            leave_date=body.leave_date,
        )
    return {"faculty": updated_fac, "substitution_agent": agent_result}


@router.post("/attendance")
def mark_attendance(body: BulkAttendanceRequest, claims: dict = Depends(require_roles("FACULTY"))):
    repo = get_repository()
    fac = _get_faculty_context(claims)
    try:
        updated = repo.record_bulk_attendance(
            faculty_id=fac["id"],
            course_id=body.course_id,
            att_date=body.date,
            period_number=body.period_number,
            records=[r.model_dump() for r in body.records],
        )
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc

    triggered_interventions = []
    for item in updated:
        if float(item["attendance_pct"]) < 75.0 or int(item["consecutive_absences"]) >= 3:
            res = run_intervention_agent(
                student_id=item["student_id"],
                trigger_reason="ATTENDANCE_THRESHOLD_BREACH",
                course_id=body.course_id,
                target_role="ADMIN",
            )
            if res.get("staged_approval"):
                triggered_interventions.append(res["staged_approval"])

    return {
        "updated_count": len(updated),
        "records": updated,
        "triggered_interventions": triggered_interventions,
    }


@router.post("/behavior")
def log_behavior(body: BehaviorLogRequest, claims: dict = Depends(require_roles("FACULTY"))):
    repo = get_repository()
    fac = _get_faculty_context(claims)
    log_entry = repo.create_behavior_log(
        faculty_id=fac["id"],
        student_id=body.student_id,
        course_id=body.course_id,
        sentiment=body.sentiment,
        category=body.category,
        note=body.note,
    )
    agent_result = None
    if body.sentiment == "CONCERN":
        # Stage Faculty-reviewable intervention draft (also visible in Admin HITL Queue)
        agent_result = run_intervention_agent(
            student_id=body.student_id,
            trigger_reason="BEHAVIOR_CONCERN",
            course_id=body.course_id,
            target_role="FACULTY",
        )
    return {"behavior_log": log_entry, "intervention_agent": agent_result}


@router.post("/courses/{course_id}/materials")
def post_material(
    course_id: str,
    body: PostMaterialRequest,
    claims: dict = Depends(require_roles("FACULTY")),
):
    repo = get_repository()
    fac = _get_faculty_context(claims)
    try:
        mat = repo.post_course_material(
            faculty_id=fac["id"],
            course_id=course_id,
            title=body.title,
            material_type=body.material_type,
            content_summary=body.content_summary,
            file_url=body.file_url,
            module_name=body.module_name,
        )
        return {"material": mat}
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


@router.post("/courses/{course_id}/assignments")
def post_assignment(
    course_id: str,
    body: PostAssignmentRequest,
    claims: dict = Depends(require_roles("FACULTY")),
):
    repo = get_repository()
    fac = _get_faculty_context(claims)
    try:
        res = repo.post_assignment(
            faculty_id=fac["id"],
            course_id=course_id,
            title=body.title,
            description=body.description,
            due_date=body.due_date,
            max_marks=body.max_marks,
        )
        sync_res = sync_on_assignment_posted(res)
        return {**res, "academic_sync_agent": sync_res}
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


@router.post("/submissions/{submission_id}/grade")
def grade_submission(
    submission_id: str,
    body: GradeSubmissionRequest,
    claims: dict = Depends(require_roles("FACULTY")),
):
    repo = get_repository()
    fac = _get_faculty_context(claims)
    try:
        graded = repo.grade_submission(fac["id"], submission_id, body.score, body.feedback)
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc

    agent_result = None
    prev_score = float(graded.get("previous_internal_score", 0.0))
    new_score = float(graded.get("new_internal_score", 0.0))
    if float(graded["score_pct"]) < 50.0 or (prev_score > 0 and (prev_score - new_score) >= 15.0):
        agent_result = run_intervention_agent(
            student_id=graded["student_id"],
            trigger_reason="GRADE_DROP",
            course_id=graded["course_id"],
            target_role="FACULTY",
        )
    return {"graded": graded, "intervention_agent": agent_result}


@router.get("/approvals")
def faculty_approvals(claims: dict = Depends(require_roles("FACULTY"))):
    repo = get_repository()
    fac = _get_faculty_context(claims)
    items = repo.list_approvals(faculty_user_id=claims["sub"], faculty_id=fac["id"])
    return {"approvals": items}

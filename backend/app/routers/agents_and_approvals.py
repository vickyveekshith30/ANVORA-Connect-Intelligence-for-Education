from __future__ import annotations

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.agents.academic_sync_agent import run_deadline_sweep_agent
from app.agents.intervention_agent import run_intervention_agent, run_monthly_digest_agent
from app.agents.substitution_agent import run_substitution_agent
from app.db.repository import get_repository
from app.models.schemas import AgentRunRequest, ApprovalDecisionRequest, WebhookEventRequest
from app.services.auth import require_roles

router = APIRouter(prefix="/api/v1", tags=["Agentic AI & HITL Approvals"])


@router.get("/approvals")
def list_approvals(
    category: Optional[str] = Query(default=None),
    approval_status: Optional[str] = Query(default=None, alias="status"),
    claims: dict = Depends(require_roles("ADMIN", "FACULTY")),
):
    repo = get_repository()
    if claims["role"] == "FACULTY":
        fac = repo.get_faculty_by_user_id(claims["sub"])
        if not fac:
            return {"approvals": []}
        items = repo.list_approvals(
            category=category,
            status=approval_status,
            faculty_user_id=claims["sub"],
            faculty_id=fac["id"],
        )
        return {"approvals": items}

    return {"approvals": repo.list_approvals(category=category, status=approval_status)}


@router.post("/approvals/{approval_id}/approve")
def approve_and_send(
    approval_id: str,
    body: ApprovalDecisionRequest,
    claims: dict = Depends(require_roles("ADMIN", "FACULTY")),
):
    repo = get_repository()
    existing = repo.get_approval(approval_id)
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Approval card not found")

    if claims["role"] == "FACULTY" and existing["target_role"] != "FACULTY":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Admin can approve institutional/admin-level queue items.",
        )

    result = repo.approve_and_execute(
        approval_id=approval_id,
        reviewer_user_id=claims["sub"],
        reviewer_role=claims["role"],
        draft_message_en=body.draft_message_en,
        draft_message_local=body.draft_message_local,
        review_note=body.review_note,
        substitution_overrides=body.substitution_overrides,
    )
    return result


@router.post("/approvals/{approval_id}/reject")
def reject_approval(
    approval_id: str,
    body: ApprovalDecisionRequest,
    claims: dict = Depends(require_roles("ADMIN", "FACULTY")),
):
    repo = get_repository()
    existing = repo.get_approval(approval_id)
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Approval card not found")
    if claims["role"] == "FACULTY" and existing["target_role"] != "FACULTY":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Admin can reject institutional/admin-level queue items.",
        )
    return repo.reject_approval(
        approval_id=approval_id,
        reviewer_user_id=claims["sub"],
        reviewer_role=claims["role"],
        review_note=body.review_note,
    )


@router.post("/agents/intervention/run")
def trigger_intervention_agent(
    body: AgentRunRequest,
    claims: dict = Depends(require_roles("ADMIN", "FACULTY")),
):
    repo = get_repository()
    if body.student_id:
        res = run_intervention_agent(
            student_id=body.student_id,
            trigger_reason=body.trigger_reason,
            course_id=body.course_id,
            target_role="ADMIN" if claims["role"] == "ADMIN" else "FACULTY",
        )
        return {"results": [res]}

    results = []
    for st in repo.list_students():
        res = run_intervention_agent(
            student_id=st["id"],
            trigger_reason=body.trigger_reason,
            course_id=body.course_id,
            target_role="ADMIN",
        )
        results.append(res)
    return {"results": results}


@router.post("/agents/substitution/run")
def trigger_substitution_agent(
    body: AgentRunRequest,
    claims: dict = Depends(require_roles("ADMIN", "FACULTY")),
):
    return run_substitution_agent(
        faculty_id=body.faculty_id,
        day_of_week=body.day_of_week,
    )


@router.post("/cron/monthly-digest")
def trigger_monthly_digest(claims: dict = Depends(require_roles("ADMIN"))):
    return run_monthly_digest_agent()


@router.post("/cron/deadline-sweep")
def trigger_deadline_sweep(claims: dict = Depends(require_roles("ADMIN", "FACULTY"))):
    return run_deadline_sweep_agent(hours_window=48)


@router.post("/webhooks/events")
def ingest_webhook_event(
    body: WebhookEventRequest,
    claims: dict = Depends(require_roles("ADMIN", "FACULTY")),
):
    event = body.event_name.upper()
    pl = body.payload
    if event in ("ATTENDANCE_UPDATED", "GRADE_UPDATED", "BEHAVIOR_CONCERN"):
        student_id = pl.get("student_id")
        if not student_id:
            raise HTTPException(status_code=400, detail="payload.student_id is required")
        return run_intervention_agent(
            student_id=student_id,
            trigger_reason=event,
            course_id=pl.get("course_id"),
            target_role="ADMIN",
        )
    if event == "FACULTY_ON_LEAVE":
        return run_substitution_agent(
            faculty_id=pl.get("faculty_id"),
            day_of_week=pl.get("day_of_week"),
        )
    if event == "DEADLINE_SWEEP":
        return run_deadline_sweep_agent(hours_window=int(pl.get("hours", 48)))
    if event == "MONTHLY_DIGEST":
        return run_monthly_digest_agent()

    raise HTTPException(status_code=400, detail=f"Unsupported webhook event_name: {body.event_name}")

from __future__ import annotations

from fastapi import APIRouter, HTTPException, status

from app.db.repository import get_repository
from app.models.schemas import ParentAckSubmitRequest

router = APIRouter(prefix="/api/v1/parent-ack", tags=["Passwordless Parent Magic Link"])


@router.get("/{token}")
def get_parent_ack_card(token: str):
    """Public passwordless magic-link lookup: parents do NOT have logins or passwords."""
    repo = get_repository()
    comm = repo.get_parent_ack_by_token(token)
    if not comm:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Magic link token is invalid or has expired.",
        )
    return {
        "id": comm["id"],
        "student_name": comm["student_name"],
        "usn": comm["usn"],
        "department": comm["department"],
        "semester": comm["semester"],
        "section": comm["section"],
        "parent_name": comm["parent_name"],
        "communication_type": comm["communication_type"],
        "channel": comm["channel"],
        "language": comm["language"],
        "message_en": comm["message_en"],
        "message_local": comm["message_local"],
        "status": comm["status"],
        "sent_at": comm["sent_at"],
        "acknowledged_at": comm["acknowledged_at"],
        "parent_feedback_note": comm["parent_feedback_note"],
        "callback_requested": comm["callback_requested"],
    }


@router.post("/{token}")
def submit_parent_ack(token: str, body: ParentAckSubmitRequest):
    """Public passwordless acknowledgment submission updating acknowledged_at and parent_feedback_note."""
    repo = get_repository()
    try:
        updated = repo.submit_parent_ack(
            token=token,
            feedback_note=body.parent_feedback_note,
            callback_requested=body.callback_requested,
        )
        return {
            "status": "ACKNOWLEDGED",
            "acknowledged_at": updated.get("acknowledged_at"),
            "parent_feedback_note": updated.get("parent_feedback_note"),
            "callback_requested": updated.get("callback_requested"),
        }
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc

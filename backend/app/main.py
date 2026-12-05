from __future__ import annotations

from contextlib import asynccontextmanager

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.db.repository import get_repository
from app.models.schemas import ParentAckSubmitRequest
from app.routers import admin, agents_and_approvals, auth, faculty, parent_ack, student
from app.services.auth import require_roles
from app.services.monthly_digest import (
    MONTHLY_REPORTS_STORE,
    SMS_DISPATCH_LOGS,
    dispatch_monthly_sms_reports,
)

scheduler = AsyncIOScheduler(timezone="Asia/Kolkata")


def _get_students_as_dicts() -> list[dict]:
    repo = get_repository()
    repo.ensure_initialized()
    raw_students = repo.list_students()
    students: list[dict] = []
    for s in raw_students:
        if isinstance(s, dict):
            students.append(s)
        elif hasattr(s, "model_dump"):
            students.append(s.model_dump())
        elif hasattr(s, "dict"):
            students.append(s.dict())
        else:
            students.append(vars(s))
    return students


async def run_monthly_parent_sms_job() -> None:
    students = _get_students_as_dicts()
    await dispatch_monthly_sms_reports(students)


@asynccontextmanager
async def lifespan(_: FastAPI):
    get_repository().ensure_initialized()
    scheduler = AsyncIOScheduler(timezone="Asia/Kolkata")
    scheduler.add_job(
        run_monthly_parent_sms_job,
        CronTrigger(day=1, hour=9, minute=0),
        id="monthly_parent_sms_job",
        replace_existing=True,
    )
    scheduler.start()
    yield
    scheduler.shutdown(wait=False)


settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="Smart School/College Management & Intervention Assistant with LangGraph Agents and HITL Approvals",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        settings.frontend_url,
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(student.router)
app.include_router(faculty.router)
app.include_router(admin.router)
app.include_router(agents_and_approvals.router)
app.include_router(parent_ack.router)


@app.get("/health")
def health():
    repo = get_repository()
    repo.ensure_initialized()
    return {
        "status": "healthy",
        "service": settings.app_name,
        "storage_mode": settings.storage_mode,
        "gemini_configured": bool(settings.gemini_api_key),
    }
@app.post("/api/admin/monthly-reports/dispatch")
async def trigger_monthly_sms_now():
    """Manual trigger for Admin dashboard and hackathon demo."""
    students = _get_students_as_dicts()
    return await dispatch_monthly_sms_reports(students)


@app.get("/api/admin/monthly-reports/logs")
async def get_monthly_sms_logs():
    return {"logs": SMS_DISPATCH_LOGS}


@app.get("/api/parent/report/{token}")
async def get_student_report_by_token(token: str):
    report = MONTHLY_REPORTS_STORE.get(token)
    if not report:
        raise HTTPException(status_code=404, detail="Report link invalid or expired")
    return report


@app.post("/api/parent/report/{token}")
async def acknowledge_student_report_by_token(token: str, body: ParentAckSubmitRequest):
    updated = acknowledge_monthly_report(
        token=token,
        feedback_note=body.parent_feedback_note,
        callback_requested=body.callback_requested,
    )
    if not updated:
        raise HTTPException(status_code=404, detail="Report link invalid or expired")
    return {
        "status": "ACKNOWLEDGED",
        "acknowledged_at": updated.get("acknowledged_at"),
        "parent_feedback_note": updated.get("parent_feedback_note"),
        "callback_requested": updated.get("callback_requested", False),
    }

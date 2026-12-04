from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.db.repository import get_repository
from app.routers import admin, agents_and_approvals, auth, faculty, parent_ack, student


@asynccontextmanager
async def lifespan(_: FastAPI):
    get_repository().ensure_initialized()
    yield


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

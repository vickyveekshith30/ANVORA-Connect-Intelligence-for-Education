from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status

from app.db.repository import get_repository
from app.models.schemas import AuthResponse, DemoLoginRequest, LoginRequest, UserPublic
from app.services.auth import (
    create_access_token,
    get_current_user_claims,
    to_user_public,
    verify_password,
)

router = APIRouter(prefix="/api/v1/auth", tags=["Authentication"])


def _build_auth_response(user: dict) -> AuthResponse:
    token = create_access_token(user)
    user_pub = to_user_public(user)
    if user_pub.role == "STUDENT" and user_pub.usn:
        redirect_to = f"/student?usn={user_pub.usn}"
    else:
        redirect_to = f"/{user_pub.role.lower()}"

    return AuthResponse(
        access_token=token,
        user=user_pub,
        role=user_pub.role,
        user_id=user_pub.id,
        student_id=user_pub.student_id,
        usn=user_pub.usn,
        full_name=user_pub.full_name,
        redirect_to=redirect_to,
    )


@router.get("/demo-accounts")
def list_demo_accounts() -> dict[str, list[dict]]:
    repo = get_repository()
    accounts = repo.list_demo_accounts()
    return {"accounts": accounts}


@router.post("/login", response_model=AuthResponse)
def login(body: LoginRequest) -> AuthResponse:
    raw_identifier = (body.identifier or body.email or "").strip()
    if not raw_identifier:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Student USN or institutional email is required.",
        )

    repo = get_repository()
    # Resolve against students.usn case-insensitively first, then fall back to email
    user = repo.get_user_by_usn(raw_identifier)
    if not user:
        user = repo.get_user_by_email(raw_identifier)

    if not user or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid credentials for '{raw_identifier}'. Try USN 4AL23CS001 or staff email.",
        )
    return _build_auth_response(user)


@router.post("/demo-login", response_model=AuthResponse)
def demo_login(body: DemoLoginRequest) -> AuthResponse:
    repo = get_repository()
    user = repo.get_demo_user_for_role(body.role, user_id=body.user_id, usn=body.usn)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Demo user not found for role {body.role}",
        )
    return _build_auth_response(user)


@router.get("/me", response_model=UserPublic)
def get_me(claims: dict = Depends(get_current_user_claims)) -> UserPublic:
    repo = get_repository()
    user = repo.get_user_by_id(claims["sub"])
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return to_user_public(user)

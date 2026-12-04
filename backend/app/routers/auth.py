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


@router.get("/demo-accounts")
def list_demo_accounts() -> dict[str, list[dict]]:
    repo = get_repository()
    accounts = repo.list_demo_accounts()
    return {"accounts": accounts}


@router.post("/login", response_model=AuthResponse)
def login(body: LoginRequest) -> AuthResponse:
    repo = get_repository()
    user = repo.get_user_by_email(body.email)
    if not user or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    token = create_access_token(user)
    return AuthResponse(access_token=token, user=to_user_public(user))


@router.post("/demo-login", response_model=AuthResponse)
def demo_login(body: DemoLoginRequest) -> AuthResponse:
    repo = get_repository()
    user = repo.get_demo_user_for_role(body.role, body.user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Demo user not found for role {body.role}",
        )
    token = create_access_token(user)
    return AuthResponse(access_token=token, user=to_user_public(user))


@router.get("/me", response_model=UserPublic)
def get_me(claims: dict = Depends(get_current_user_claims)) -> UserPublic:
    repo = get_repository()
    user = repo.get_user_by_id(claims["sub"])
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return to_user_public(user)

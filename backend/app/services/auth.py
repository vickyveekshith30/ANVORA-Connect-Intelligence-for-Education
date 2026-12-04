from __future__ import annotations

import hashlib
import hmac
from datetime import datetime, timedelta, timezone
from typing import Any, Callable, Optional

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import get_settings
from app.models.schemas import UserPublic, UserRole

bearer_scheme = HTTPBearer(auto_error=False)
DEMO_FIXED_HASH = "pbkdf2_sha256$demo$4f3d2e1a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2e"


def hash_password(password: str, salt: str = "campuspulse") -> str:
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000).hex()
    return f"pbkdf2_sha256${salt}${digest}"


def verify_password(password: str, stored_hash: str) -> bool:
    if stored_hash == DEMO_FIXED_HASH and password == "demo1234":
        return True
    parts = stored_hash.split("$")
    if len(parts) == 3 and parts[0] == "pbkdf2_sha256":
        candidate = hash_password(password, salt=parts[1])
        return hmac.compare_digest(candidate, stored_hash)
    return hmac.compare_digest(password, stored_hash)


def create_access_token(user: dict[str, Any]) -> str:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user["id"],
        "email": user["email"],
        "role": user["role"],
        "full_name": user["full_name"],
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=settings.jwt_expire_minutes)).timestamp()),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> dict[str, Any]:
    settings = get_settings()
    try:
        return jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid or expired session token: {exc}",
        ) from exc


def get_current_user_claims(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> dict[str, Any]:
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please log in.",
        )
    return decode_access_token(credentials.credentials)


def require_roles(*allowed_roles: UserRole) -> Callable[..., dict[str, Any]]:
    def _dependency(claims: dict[str, Any] = Depends(get_current_user_claims)) -> dict[str, Any]:
        role = claims.get("role")
        if role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied for role '{role}'. Required: {', '.join(allowed_roles)}.",
            )
        return claims

    return _dependency


def to_user_public(user_row: dict[str, Any]) -> UserPublic:
    return UserPublic(
        id=user_row["id"],
        email=user_row["email"],
        full_name=user_row["full_name"],
        role=user_row["role"],
        preferred_language=user_row["preferred_language"],
        avatar_url=user_row.get("avatar_url"),
        phone=user_row.get("phone"),
        student_id=user_row.get("student_id"),
        faculty_id=user_row.get("faculty_id"),
        usn=user_row.get("usn"),
        employee_id=user_row.get("employee_id"),
        department=user_row.get("department"),
        semester=user_row.get("semester"),
        section=user_row.get("section"),
    )

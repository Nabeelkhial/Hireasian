from __future__ import annotations

import os
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

import jwt
from fastapi import Depends, Header, HTTPException, status
from passlib.context import CryptContext
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_session
from app.models.candidate import Candidate
from app.modules.billing.plans import daily_cap_for, has_active_plan

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Local JWT for email/password. Production may set SUPABASE_JWT_SECRET to accept Supabase tokens.
JWT_SECRET = (
    os.getenv("HIREASIAN_JWT_SECRET")
    or os.getenv("SUPABASE_JWT_SECRET")
    or "hireasian-dev-secret-change-me-32b"
)
JWT_ALG = "HS256"
# Access tokens are short-lived; refresh sessions handle long-lived continuity.
JWT_ACCESS_HOURS = int(os.getenv("HIREASIAN_JWT_ACCESS_HOURS") or "24")
# Legacy alias kept for any imports
JWT_HOURS = JWT_ACCESS_HOURS


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(password: str, password_hash: str | None) -> bool:
    if not password_hash:
        return False
    return pwd_context.verify(password, password_hash)


def mint_access_token(*, candidate_id: uuid.UUID, email: str, auth_sub: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": auth_sub,
        "typ": "candidate",
        "candidate_id": str(candidate_id),
        "email": email,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(hours=JWT_ACCESS_HOURS)).timestamp()),
        "iss": "hireasian",
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)


def mint_employer_access_token(*, employer_user_id: uuid.UUID, email: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": f"employer:{employer_user_id}",
        "typ": "employer",
        "employer_user_id": str(employer_user_id),
        "email": email,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(hours=JWT_ACCESS_HOURS)).timestamp()),
        "iss": "hireasian",
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)


def get_current_employer_user(
    session: Session = Depends(get_session),
    authorization: str | None = Header(default=None),
):
    from app.models.employer import EmployerUser

    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Authorization required")
    token = authorization.split(" ", 1)[1].strip()
    payload = decode_access_token(token)
    if payload.get("typ") == "candidate":
        raise HTTPException(status_code=403, detail="Employer token required")
    eid = payload.get("employer_user_id")
    if not eid or payload.get("typ") not in {"employer", None}:
        # typ None only if legacy; still require employer_user_id
        if not eid:
            raise HTTPException(status_code=401, detail="Employer token required")
    try:
        user = session.get(EmployerUser, uuid.UUID(str(eid)))
    except ValueError as exc:
        raise HTTPException(status_code=401, detail="Invalid employer token") from exc
    if user is None or not user.is_active:
        raise HTTPException(status_code=401, detail="Employer user not found")
    return user


def decode_access_token(token: str) -> dict[str, Any]:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        ) from exc


def owner_key_from_headers(
    authorization: str | None = Header(default=None),
    x_device_id: str | None = Header(default=None, alias="X-Device-Id"),
) -> str:
    """Prefer Bearer JWT subject; fall back to X-Device-Id for anonymous/legacy."""
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1].strip()
        payload = decode_access_token(token)
        sub = payload.get("sub")
        if not sub:
            raise HTTPException(status_code=401, detail="Token missing sub")
        return str(sub)
    return (x_device_id or "anonymous").strip() or "anonymous"


def get_current_candidate(
    session: Session = Depends(get_session),
    authorization: str | None = Header(default=None),
) -> Candidate:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Authorization required")
    token = authorization.split(" ", 1)[1].strip()
    payload = decode_access_token(token)
    if payload.get("typ") == "employer":
        raise HTTPException(status_code=403, detail="Candidate token required")
    sub = str(payload.get("sub") or "")
    row = session.scalar(select(Candidate).where(Candidate.auth_sub == sub))
    if row is None:
        cid = payload.get("candidate_id")
        if cid:
            try:
                row = session.get(Candidate, uuid.UUID(str(cid)))
            except ValueError:
                row = None
    if row is None:
        raise HTTPException(status_code=401, detail="Candidate not found")
    if getattr(row, "deleted_at", None) is not None:
        raise HTTPException(
            status_code=401,
            detail="Session expired — account scheduled for deletion. Sign in again to cancel.",
        )
    return row


def get_optional_candidate(
    session: Session = Depends(get_session),
    authorization: str | None = Header(default=None),
) -> Candidate | None:
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    try:
        return get_current_candidate(session=session, authorization=authorization)
    except HTTPException:
        return None


def reset_application_window(candidate: Candidate) -> None:
    key = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    if candidate.applications_day_key != key:
        candidate.applications_day_key = key
        candidate.applications_count_day = 0


def can_prepare_application(candidate: Candidate) -> bool:
    from app.modules.profile.resume_ready import candidate_has_ready_resume

    if not has_active_plan(candidate):
        return False
    if not candidate_has_ready_resume(candidate):
        return False
    reset_application_window(candidate)
    cap = daily_cap_for(candidate.plan)
    return candidate.applications_count_day < cap


def consume_application_quota(candidate: Candidate) -> None:
    reset_application_window(candidate)
    if not has_active_plan(candidate):
        raise HTTPException(status_code=402, detail="Active plan required to prepare applications")
    cap = daily_cap_for(candidate.plan)
    if candidate.applications_count_day >= cap:
        raise HTTPException(
            status_code=429,
            detail=f"Daily application cap reached ({cap}). Try again tomorrow.",
        )
    candidate.applications_count_day += 1


def refund_application_quota(candidate: Candidate) -> None:
    """AI failures never burn a prepare credit."""
    reset_application_window(candidate)
    if candidate.applications_count_day > 0:
        candidate.applications_count_day -= 1


# Back-compat aliases used by older routers during migration
def reset_tailor_window(candidate: Candidate) -> None:
    reset_application_window(candidate)


def can_tailor(candidate: Candidate) -> bool:
    return can_prepare_application(candidate)


def consume_tailor(candidate: Candidate) -> None:
    consume_application_quota(candidate)

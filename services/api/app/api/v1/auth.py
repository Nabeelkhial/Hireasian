from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import (
    get_current_candidate,
    hash_password,
    mint_access_token,
    reset_application_window,
    verify_password,
)
from app.db import get_session
from app.models.application import Application
from app.models.candidate import Candidate
from app.modules.account.auth_tokens import (
    PURPOSE_EMAIL_VERIFY,
    PURPOSE_PASSWORD_RESET,
    consume_auth_token,
    issue_auth_token,
)
from app.modules.account.refresh import (
    issue_refresh_session,
    revoke_all_for_subject,
    revoke_refresh_token,
    rotate_refresh_token,
)
from app.modules.analytics import capture
from app.modules.billing.plans import daily_cap_for, free_launch, has_active_plan
from app.modules.email.service import email_provider_status, send_security_email
from app.modules.profile.resume_ready import candidate_has_ready_resume
from app.modules.profile.sanitize import sanitize_plain_text
from app.modules.marketplace.events import emit_marketplace_event
from app.modules.rate_limit import check_rate_limit, client_ip
from app.platform.outbox import enqueue_outbox
from app.settings import (
    KNOWN_DEV_BYPASS_PASSWORDS,
    is_production,
    require_email_verification,
)

router = APIRouter(tags=["auth"])


def _reject_dev_bypass_password(password: str) -> None:
    """Hard-block known lab passwords outside development."""
    if password in KNOWN_DEV_BYPASS_PASSWORDS and is_production():
        raise HTTPException(
            status_code=400,
            detail="Dev bypass passwords are disabled in production.",
        )


def _require_verified_or_raise(row: Candidate) -> None:
    if not require_email_verification():
        return
    if row.email_verified_at is None:
        raise HTTPException(
            status_code=403,
            detail="Verify your email before continuing. Check your inbox for a confirmation link.",
        )


class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8)
    first: str = ""
    last: str = ""
    # Soft acquisition attribution — optional; never required for signup
    acquisition_source: str | None = Field(default=None, max_length=64)
    acquisition_medium: str | None = Field(default=None, max_length=64)
    acquisition_campaign: str | None = Field(default=None, max_length=128)


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)


class CandidateOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: str
    first: str
    last: str
    country: str
    phone: str
    profile: dict[str, Any]
    resume_facts: list[Any]
    resume_status: str
    resume_ready: bool
    email_verified: bool
    discoverable_to_employers: bool
    share_resume_on_apply: bool
    # A suggestion only: shown for the candidate to confirm, never used as work authorisation.
    suggested_country_code: str | None = None
    plan: str
    plus_active: bool
    plus_trial: bool
    applications_count_day: int
    applications_daily_cap: int
    can_prepare: bool
    can_mock_interview: bool
    # Legacy fields for older clients
    tailor_count_month: int
    tailor_limit: int
    can_tailor: bool
    free_launch: bool = False  # every feature free (HIREASIAN_FREE_LAUNCH); app hides plan sales


class AuthResponse(BaseModel):
    access_token: str
    refresh_token: str | None = None
    token_type: str = "bearer"
    expires_in: int | None = None
    candidate: CandidateOut


class ProfilePatchIn(BaseModel):
    first: str | None = None
    last: str | None = None
    country: str | None = None
    phone: str | None = None
    profile: dict[str, Any] | None = None


def _suggest_country(row: Candidate) -> str | None:
    """ISO-2 guess from the resume location or signup country, for prefilling a confirm field."""
    from hireasian_ingestion.geo import _match_country

    profile = row.profile or {}
    for text in (profile.get("location"), row.country):
        if text and isinstance(text, str):
            _, code, _ = _match_country(text)
            if code:
                return code
    return None


def _to_out(row: Candidate) -> CandidateOut:
    reset_application_window(row)
    cap = daily_cap_for(row.plan) if has_active_plan(row) else 0
    used = row.applications_count_day
    ready = candidate_has_ready_resume(row)
    can = has_active_plan(row) and used < cap and ready
    return CandidateOut(
        id=str(row.id),
        email=row.email,
        first=row.first,
        last=row.last,
        country=row.country,
        phone=row.phone,
        profile=row.profile or {},
        resume_facts=row.resume_facts or [],
        resume_status=row.resume_status or "missing",
        resume_ready=ready,
        email_verified=row.email_verified_at is not None,
        discoverable_to_employers=bool(row.discoverable_to_employers),
        share_resume_on_apply=bool(row.share_resume_on_apply),
        suggested_country_code=_suggest_country(row),
        plan=row.plan or "",
        plus_active=row.plus_active or has_active_plan(row),
        plus_trial=row.plus_trial,
        applications_count_day=used,
        applications_daily_cap=cap,
        can_prepare=can,
        can_mock_interview=can,
        tailor_count_month=used,
        tailor_limit=cap,
        can_tailor=can,
        free_launch=free_launch(),
    )


@router.post("/auth/register", response_model=AuthResponse)
def register(
    body: RegisterIn,
    request: Request,
    session: Session = Depends(get_session),
) -> AuthResponse:
    check_rate_limit(f"candidate_register:{client_ip(request)}", limit=10, window_seconds=3600)
    _reject_dev_bypass_password(body.password)
    email = body.email.lower().strip()
    existing = session.scalar(select(Candidate).where(Candidate.email == email))
    if existing is not None:
        raise HTTPException(status_code=409, detail="Email already registered")

    cid = uuid4()
    first = sanitize_plain_text(body.first, field="first")
    last = sanitize_plain_text(body.last, field="last")
    attribution: dict[str, Any] = {}
    if body.acquisition_source:
        attribution["acquisition_source"] = body.acquisition_source.strip()[:64]
    if body.acquisition_medium:
        attribution["acquisition_medium"] = body.acquisition_medium.strip()[:64]
    if body.acquisition_campaign:
        attribution["acquisition_campaign"] = body.acquisition_campaign.strip()[:128]
    profile: dict[str, Any] = {"attribution": attribution} if attribution else {}
    # Beta default: email_verified_at stays null until SMTP verification ships;
    # REQUIRE_EMAIL_VERIFICATION=false still mints usable tokens immediately.
    row = Candidate(
        id=cid,
        auth_sub=str(cid),
        email=email,
        password_hash=hash_password(body.password),
        first=first,
        last=last,
        profile=profile,
        resume_facts=[],
        plan="",
        email_verified_at=None,
    )
    session.add(row)
    enqueue_outbox(
        session,
        event_type="candidate.registered",
        aggregate_type="candidate",
        aggregate_id=str(cid),
        payload={"candidate_id": str(cid)},
    )
    emit_marketplace_event(
        session,
        event_name="candidate_registered",
        actor_type="candidate",
        actor_id=cid,
        candidate_id=cid,
        idempotency_key=f"candidate_registered:{cid}",
        properties={
            "source": "auth_register",
            "acquisition_source": attribution.get("acquisition_source"),
            "acquisition_medium": attribution.get("acquisition_medium"),
        },
    )
    session.flush()
    # Persist the account before branching — verification mode must not lose the row.
    session.commit()
    session.refresh(row)

    # When verification is required, issue a verify token and withhold session tokens.
    if require_email_verification():
        raw_verify = issue_auth_token(
            session, candidate_id=row.id, purpose=PURPOSE_EMAIL_VERIFY
        )
        send_security_email(
            to_email=email,
            subject="Verify your OpenJobClaw email",
            body=(
                "Confirm your email with this one-time token in the app "
                f"(expires in 24 hours): {raw_verify}"
            ),
            idempotency_key=f"email_verify:{row.id}",
        )
        session.commit()
        raise HTTPException(
            status_code=403,
            detail=(
                "Account created. Verify your email before signing in — "
                "check your inbox for a confirmation link."
            ),
        )

    access = mint_access_token(candidate_id=row.id, email=row.email, auth_sub=row.auth_sub)
    refresh_raw, _ = issue_refresh_session(
        session, subject_type="candidate", subject_id=row.id
    )
    session.commit()
    session.refresh(row)
    from app.auth import JWT_ACCESS_HOURS

    return AuthResponse(
        access_token=access,
        refresh_token=refresh_raw,
        expires_in=JWT_ACCESS_HOURS * 3600,
        candidate=_to_out(row),
    )


@router.post("/auth/login", response_model=AuthResponse)
def login(
    body: LoginIn,
    request: Request,
    session: Session = Depends(get_session),
) -> AuthResponse:
    check_rate_limit(f"candidate_login:{client_ip(request)}", limit=30, window_seconds=900)
    check_rate_limit(f"candidate_login_email:{body.email.lower().strip()}", limit=20, window_seconds=900)
    _reject_dev_bypass_password(body.password)
    email = body.email.lower().strip()
    row = session.scalar(select(Candidate).where(Candidate.email == email))
    if row is None or not verify_password(body.password, row.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    _require_verified_or_raise(row)
    # Signing in cancels a pending soft-delete
    if row.deleted_at is not None:
        row.deleted_at = None
        row.deletion_purge_at = None
        capture("account_deletion_cancelled", properties={"reason": "login"})
    access = mint_access_token(candidate_id=row.id, email=row.email, auth_sub=row.auth_sub)
    refresh_raw, _ = issue_refresh_session(
        session, subject_type="candidate", subject_id=row.id
    )
    session.commit()
    session.refresh(row)
    from app.auth import JWT_ACCESS_HOURS

    return AuthResponse(
        access_token=access,
        refresh_token=refresh_raw,
        expires_in=JWT_ACCESS_HOURS * 3600,
        candidate=_to_out(row),
    )


class SupabaseIn(BaseModel):
    access_token: str = Field(min_length=20, max_length=4096)


def _supabase_user(access_token: str) -> dict[str, Any]:
    """Ask Supabase Auth who this token belongs to — Supabase verifies signature + expiry.

    ponytail: one network hop per OAuth sign-in instead of local JWKS verification;
    move to JWKS if sign-in volume makes the hop matter.
    """
    import os

    import httpx

    url = (os.getenv("SUPABASE_URL") or "").rstrip("/")
    key = os.getenv("SUPABASE_ANON_KEY") or ""
    if not url or not key:
        raise HTTPException(status_code=503, detail="Google and Apple sign-in are not configured")
    try:
        r = httpx.get(
            f"{url}/auth/v1/user",
            headers={"apikey": key, "Authorization": f"Bearer {access_token}"},
            timeout=10,
        )
    except httpx.HTTPError:
        raise HTTPException(status_code=502, detail="Sign-in provider unavailable") from None
    if r.status_code != 200:
        raise HTTPException(status_code=401, detail="Sign-in expired or invalid — try again")
    return r.json()


@router.post("/auth/supabase", response_model=AuthResponse)
def supabase_sign_in(
    body: SupabaseIn,
    request: Request,
    session: Session = Depends(get_session),
) -> AuthResponse:
    """Google / Apple sign-in: exchange a Supabase session for a OpenJobClaw session."""
    check_rate_limit(f"candidate_oauth:{client_ip(request)}", limit=30, window_seconds=900)
    user = _supabase_user(body.access_token)
    sub = f"supabase:{user.get('id')}"
    email = (user.get("email") or "").lower().strip()
    if not user.get("id") or not email:
        raise HTTPException(status_code=400, detail="Your account didn't share an email address")
    confirmed = bool(user.get("email_confirmed_at") or user.get("confirmed_at"))
    meta = user.get("user_metadata") or {}
    provider = (user.get("app_metadata") or {}).get("provider") or "oauth"

    row = session.scalar(select(Candidate).where(Candidate.auth_sub == sub))
    if row is None:
        by_email = session.scalar(select(Candidate).where(Candidate.email == email))
        if by_email is not None:
            # Link only when the provider vouches for the address, or anyone could claim an account.
            if not confirmed:
                raise HTTPException(status_code=409, detail="Email already registered — log in with your password")
            # Keep auth_sub: live password sessions carry it. The confirmed-email path finds this row again.
            row = by_email
            if row.email_verified_at is None:
                row.email_verified_at = datetime.now(timezone.utc)
        else:
            name = str(meta.get("full_name") or meta.get("name") or "").split()
            cid = uuid4()
            row = Candidate(
                id=cid,
                auth_sub=sub,
                email=email,
                password_hash=None,
                first=sanitize_plain_text(name[0] if name else "", field="first"),
                last=sanitize_plain_text(" ".join(name[1:]), field="last"),
                profile={"attribution": {"acquisition_source": provider}},
                resume_facts=[],
                plan="",
                email_verified_at=datetime.now(timezone.utc) if confirmed else None,
            )
            session.add(row)
            enqueue_outbox(
                session,
                event_type="candidate.registered",
                aggregate_type="candidate",
                aggregate_id=str(cid),
                payload={"candidate_id": str(cid)},
            )
            session.flush()
    if row.deleted_at is not None:
        row.deleted_at = None
        row.deletion_purge_at = None
    access = mint_access_token(candidate_id=row.id, email=row.email, auth_sub=row.auth_sub)
    refresh_raw, _ = issue_refresh_session(session, subject_type="candidate", subject_id=row.id)
    session.commit()
    session.refresh(row)
    from app.auth import JWT_ACCESS_HOURS

    return AuthResponse(
        access_token=access,
        refresh_token=refresh_raw,
        expires_in=JWT_ACCESS_HOURS * 3600,
        candidate=_to_out(row),
    )


class RefreshIn(BaseModel):
    refresh_token: str = Field(min_length=20, max_length=512)


class LogoutIn(BaseModel):
    refresh_token: str | None = Field(default=None, min_length=20, max_length=512)


@router.post("/auth/refresh", response_model=AuthResponse)
def refresh_session(
    body: RefreshIn,
    request: Request,
    session: Session = Depends(get_session),
) -> AuthResponse:
    check_rate_limit(f"auth_refresh:{client_ip(request)}", limit=60, window_seconds=900)
    try:
        new_raw, row = rotate_refresh_token(session, body.refresh_token.strip())
    except ValueError as exc:
        code = str(exc)
        if code == "refresh_reuse":
            session.commit()
            raise HTTPException(
                status_code=401,
                detail="Refresh token reuse detected — all sessions in family revoked",
            ) from exc
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token") from exc

    if row.subject_type != "candidate":
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token")
    candidate = session.get(Candidate, row.subject_id)
    if candidate is None or candidate.deleted_at is not None:
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token")
    access = mint_access_token(
        candidate_id=candidate.id, email=candidate.email, auth_sub=candidate.auth_sub
    )
    session.commit()
    from app.auth import JWT_ACCESS_HOURS

    return AuthResponse(
        access_token=access,
        refresh_token=new_raw,
        expires_in=JWT_ACCESS_HOURS * 3600,
        candidate=_to_out(candidate),
    )


@router.post("/auth/logout")
def logout(
    body: LogoutIn,
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    """Revoke a refresh token. Access JWTs remain short-lived until natural expiry."""
    revoked = False
    if body.refresh_token:
        revoked = revoke_refresh_token(session, body.refresh_token.strip())
    session.commit()
    return {"ok": True, "refresh_revoked": revoked}


@router.post("/auth/logout/all")
def logout_all(
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    n = revoke_all_for_subject(
        session, subject_type="candidate", subject_id=candidate.id
    )
    session.commit()
    return {"ok": True, "sessions_revoked": n}


class PasswordResetRequestIn(BaseModel):
    email: EmailStr


class PasswordResetConfirmIn(BaseModel):
    token: str = Field(min_length=20, max_length=256)
    new_password: str = Field(min_length=8, max_length=128)


class EmailVerifyConfirmIn(BaseModel):
    token: str = Field(min_length=20, max_length=256)


class AuthChallengeOut(BaseModel):
    ok: bool = True
    message: str
    email_delivery: dict[str, Any]


@router.post("/auth/password-reset/request", response_model=AuthChallengeOut)
def password_reset_request(
    body: PasswordResetRequestIn,
    request: Request,
    session: Session = Depends(get_session),
) -> AuthChallengeOut:
    """Always return a generic success message. Never reveal whether the email exists."""
    check_rate_limit(f"password_reset:{client_ip(request)}", limit=10, window_seconds=3600)
    email = body.email.lower().strip()
    check_rate_limit(f"password_reset_email:{email}", limit=5, window_seconds=3600)
    row = session.scalar(select(Candidate).where(Candidate.email == email))
    if row is not None and row.deleted_at is None:
        raw = issue_auth_token(session, candidate_id=row.id, purpose=PURPOSE_PASSWORD_RESET)
        send_security_email(
            to_email=email,
            subject="Reset your OpenJobClaw password",
            body=(
                "Use this one-time token in the app to reset your password "
                f"(expires in 1 hour): {raw}"
            ),
            idempotency_key=f"password_reset:{row.id}:{hash(raw) & 0xFFFFFFFF:x}",
        )
        session.commit()
        # Raw token must never appear in API JSON — only inside the email body when delivery works.
    # The response must look the same whether or not the account exists, so it reports only
    # whether this server can send email at all.
    live = email_provider_status()["configured"]
    return AuthChallengeOut(
        message="If an account exists for that email, we've sent a reset message.",
        email_delivery={
            "status": "attempted" if live else "blocked",
            "detail": None if live else "RESEND_API_KEY not set",
            "provider": "resend",
        },
    )


@router.post("/auth/password-reset/confirm")
def password_reset_confirm(
    body: PasswordResetConfirmIn,
    request: Request,
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    check_rate_limit(f"password_reset_confirm:{client_ip(request)}", limit=20, window_seconds=3600)
    token_row = consume_auth_token(
        session, raw_token=body.token.strip(), purpose=PURPOSE_PASSWORD_RESET
    )
    if token_row is None:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")
    candidate = session.get(Candidate, token_row.candidate_id)
    if candidate is None or candidate.deleted_at is not None:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")
    candidate.password_hash = hash_password(body.new_password)
    revoke_all_for_subject(
        session, subject_type="candidate", subject_id=candidate.id
    )
    session.commit()
    capture("password_reset_completed", properties={"source": "auth"})
    return {"ok": True, "message": "Password updated. Sign in with your new password."}


@router.post("/auth/email-verification/request", response_model=AuthChallengeOut)
def email_verification_request(
    request: Request,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> AuthChallengeOut:
    check_rate_limit(f"email_verify:{candidate.id}", limit=5, window_seconds=3600)
    check_rate_limit(f"email_verify_ip:{client_ip(request)}", limit=20, window_seconds=3600)
    if candidate.email_verified_at is not None:
        return AuthChallengeOut(
            message="Email is already verified.",
            email_delivery={"status": "skipped", "detail": "already_verified", "provider": "resend"},
        )
    raw = issue_auth_token(session, candidate_id=candidate.id, purpose=PURPOSE_EMAIL_VERIFY)
    delivery = send_security_email(
        to_email=candidate.email,
        subject="Verify your OpenJobClaw email",
        body=f"Use this one-time token to verify your email (expires in 24 hours): {raw}",
        idempotency_key=f"email_verify:{candidate.id}:{hash(raw) & 0xFFFFFFFF:x}",
    )
    session.commit()
    return AuthChallengeOut(
        message=(
            "Verification message attempted. "
            "email_delivery.status blocked means RESEND_API_KEY is not configured — "
            "the token was still issued server-side for confirm when email is available."
        ),
        email_delivery=delivery,
    )


@router.post("/auth/email-verification/confirm")
def email_verification_confirm(
    body: EmailVerifyConfirmIn,
    request: Request,
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    check_rate_limit(f"email_verify_confirm:{client_ip(request)}", limit=20, window_seconds=3600)
    token_row = consume_auth_token(
        session, raw_token=body.token.strip(), purpose=PURPOSE_EMAIL_VERIFY
    )
    if token_row is None:
        raise HTTPException(status_code=400, detail="Invalid or expired verification token")
    candidate = session.get(Candidate, token_row.candidate_id)
    if candidate is None or candidate.deleted_at is not None:
        raise HTTPException(status_code=400, detail="Invalid or expired verification token")
    candidate.email_verified_at = datetime.now(timezone.utc)
    session.commit()
    return {"ok": True, "email_verified": True}


@router.get("/auth/me", response_model=CandidateOut)
def me(candidate: Candidate = Depends(get_current_candidate)) -> CandidateOut:
    return _to_out(candidate)


@router.patch("/auth/me", response_model=CandidateOut)
def patch_me(
    body: ProfilePatchIn,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> CandidateOut:
    if body.first is not None:
        candidate.first = sanitize_plain_text(body.first, field="first")
    if body.last is not None:
        candidate.last = sanitize_plain_text(body.last, field="last")
    if body.country is not None:
        candidate.country = sanitize_plain_text(body.country, field="country", max_len=120)
    if body.phone is not None:
        candidate.phone = sanitize_plain_text(body.phone, field="phone", max_len=40)
    if body.profile is not None:
        merged = dict(candidate.profile or {})
        for key, value in body.profile.items():
            if isinstance(value, str):
                merged[key] = sanitize_plain_text(value, field=f"profile.{key}", max_len=2000)
            else:
                merged[key] = value
        candidate.profile = merged
        enqueue_outbox(
            session,
            event_type="profile.changed",
            aggregate_type="candidate",
            aggregate_id=str(candidate.id),
            payload={"candidate_id": str(candidate.id), "reason": "profile_patch"},
        )
    session.commit()
    session.refresh(candidate)
    return _to_out(candidate)


class DeleteAccountIn(BaseModel):
    confirm: str = Field(description='Must be exactly "DELETE"')


class DeleteAccountOut(BaseModel):
    deleted_at: datetime
    purge_at: datetime
    message: str


@router.post("/auth/me/delete", response_model=DeleteAccountOut)
def soft_delete_account(
    body: DeleteAccountIn,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> DeleteAccountOut:
    if body.confirm.strip() != "DELETE":
        raise HTTPException(status_code=422, detail='Type DELETE to confirm')
    now = datetime.now(timezone.utc)
    purge = now + timedelta(days=30)
    candidate.deleted_at = now
    candidate.deletion_purge_at = purge
    enqueue_outbox(
        session,
        event_type="candidate.deletion_scheduled",
        aggregate_type="candidate",
        aggregate_id=str(candidate.id),
        payload={"candidate_id": str(candidate.id), "purge_at": purge.isoformat()},
    )
    session.commit()
    capture("account_deletion_scheduled", properties={"days": 30})
    return DeleteAccountOut(
        deleted_at=now,
        purge_at=purge,
        message="Account scheduled for permanent deletion in 30 days. Sign in again to cancel.",
    )


@router.get("/auth/me/export")
def export_my_data(
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    apps = session.scalars(
        select(Application).where(Application.device_id == candidate.auth_sub)
    ).all()
    capture("data_export_requested", properties={"applications": len(apps)})
    return {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "candidate": {
            "id": str(candidate.id),
            "email": candidate.email,
            "first": candidate.first,
            "last": candidate.last,
            "country": candidate.country,
            "phone": candidate.phone,
            "profile": candidate.profile or {},
            "resume_status": candidate.resume_status,
            "resume_facts": candidate.resume_facts or [],
            "plan": candidate.plan,
        },
        "applications": [
            {
                "id": str(a.id),
                "job_id": str(a.job_id),
                "status": a.status,
                "mode": a.mode,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in apps
        ],
    }

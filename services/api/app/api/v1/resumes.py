from __future__ import annotations

import os
import re
from pathlib import Path
from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import HTMLResponse, PlainTextResponse, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.auth import get_current_candidate
from app.db import get_session
from app.models.candidate import Candidate
from app.modules.profile.facts import normalize_facts
from app.modules.profile.resume_generate import render_html, render_markdown, render_pdf_bytes
from app.modules.profile.resume_ready import candidate_has_ready_resume
from app.modules.profile.resume_service import apply_document, mark_ready_if_eligible
from app.modules.profile.resume_templates import get_template, list_templates
from app.modules.rate_limit import check_rate_limit
from app.platform.outbox import enqueue_outbox
from app.platform.workflow import run_workflow

import app.workflows  # noqa: F401

router = APIRouter(tags=["resumes"])

UPLOAD_ROOT = Path(os.getenv("HIREASIAN_UPLOAD_DIR", "./uploads/resumes")).resolve()
MAX_BYTES = 5 * 1024 * 1024  # design: PDF or Word up to 5 MB
ALLOWED_EXT = {".pdf", ".docx", ".md", ".txt"}
_SAFE_NAME = re.compile(r"[^A-Za-z0-9._-]+")


def _sanitize_filename(name: str) -> str:
    base = Path(name).name  # drop any directory components
    cleaned = _SAFE_NAME.sub("_", base).strip("._") or "resume"
    if len(cleaned) > 120:
        stem = Path(cleaned).stem[:100]
        suffix = Path(cleaned).suffix[:20]
        cleaned = f"{stem}{suffix}"
    return cleaned


def _assert_under_upload_root(path: Path) -> Path:
    """Reject path traversal / absolute escapes outside the upload root."""
    root = UPLOAD_ROOT.resolve()
    try:
        resolved = path.resolve()
    except OSError as exc:
        raise HTTPException(status_code=404, detail="Original file missing") from exc
    if root not in resolved.parents and resolved.parent != root and resolved != root:
        raise HTTPException(status_code=403, detail="Resume file path rejected")
    return resolved


def _owned_upload_dest(candidate_id: UUID, filename: str) -> Path:
    safe = _sanitize_filename(filename)
    ext = Path(safe).suffix.lower()
    if ext not in ALLOWED_EXT:
        raise HTTPException(status_code=422, detail="Only PDF or DOCX (or txt/md) allowed")
    UPLOAD_ROOT.mkdir(parents=True, exist_ok=True)
    dest = UPLOAD_ROOT / f"{candidate_id}_{uuid4().hex}_{safe}"
    return _assert_under_upload_root(dest)


# Original uploads go to S3 (or any S3-compatible store via AWS_ENDPOINT_URL) when
# HIREASIAN_RESUME_BUCKET is set, so every API replica sees them; local disk otherwise.
# Stored refs: "s3://bucket/resumes/<candidate_id>/<name>" or an absolute local path.
def _bucket() -> str:
    return (os.getenv("HIREASIAN_RESUME_BUCKET") or "").strip()


def _s3():
    import boto3

    return boto3.client("s3")


def _split_s3(ref: str, candidate_id: UUID) -> tuple[str, str]:
    bucket, _, key = ref.removeprefix("s3://").partition("/")
    if not key.startswith(f"resumes/{candidate_id}/") or ".." in key:
        raise HTTPException(status_code=403, detail="Resume file ownership mismatch")
    return bucket, key


def store_resume_file(candidate_id: UUID, filename: str, raw: bytes) -> str:
    dest = _owned_upload_dest(candidate_id, filename) if not _bucket() else None
    if dest is not None:
        dest.write_bytes(raw)
        return str(dest)
    safe = _sanitize_filename(filename)
    if Path(safe).suffix.lower() not in ALLOWED_EXT:
        raise HTTPException(status_code=422, detail="Only PDF or DOCX (or txt/md) allowed")
    key = f"resumes/{candidate_id}/{uuid4().hex}_{safe}"
    _s3().put_object(Bucket=_bucket(), Key=key, Body=raw, ServerSideEncryption="AES256")
    return f"s3://{_bucket()}/{key}"


def load_resume_file(candidate_id: UUID, ref: str) -> bytes:
    if ref.startswith("s3://"):
        bucket, key = _split_s3(ref, candidate_id)
        try:
            return _s3().get_object(Bucket=bucket, Key=key)["Body"].read()
        except Exception as exc:  # noqa: BLE001
            raise HTTPException(status_code=404, detail="Original file missing") from exc
    path = _assert_under_upload_root(Path(ref))
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Original file missing")
    if not path.name.startswith(f"{candidate_id}_"):
        raise HTTPException(status_code=403, detail="Resume file ownership mismatch")
    return path.read_bytes()


def delete_resume_file(candidate_id: UUID, ref: str | None) -> None:
    """Best-effort delete of an original upload (résumé delete, account purge)."""
    if not ref:
        return
    try:
        if ref.startswith("s3://"):
            bucket, key = _split_s3(ref, candidate_id)
            _s3().delete_object(Bucket=bucket, Key=key)
            return
        p = _assert_under_upload_root(Path(ref))
        if p.is_file() and p.name.startswith(f"{candidate_id}_"):
            p.unlink(missing_ok=True)
    except Exception:  # noqa: BLE001
        pass


class ResumeFactOut(BaseModel):
    kind: str
    value: str
    source: str
    confirmed: bool
    evidence: str = ""
    section: str = ""
    text: str = ""


class ResumeParseOut(BaseModel):
    facts: list[ResumeFactOut]
    skills: list[str]
    message: str
    resume_status: str = "draft"


class ResumeParseResponse(BaseModel):
    data: ResumeParseOut


class ExperienceIn(BaseModel):
    title: str = ""
    company: str = ""
    dates: str = ""
    bullets: list[str] = Field(default_factory=list)


class EducationIn(BaseModel):
    school: str = ""
    degree: str = ""
    year: str = ""


class ProjectIn(BaseModel):
    name: str = ""
    detail: str = ""
    url: str = ""


class FromTemplateIn(BaseModel):
    template_id: str
    summary: str = ""
    experience: list[ExperienceIn] = Field(default_factory=list)
    education: list[EducationIn] = Field(default_factory=list)
    skills: list[str] = Field(default_factory=list)
    projects: list[ProjectIn] = Field(default_factory=list)


class ResumeMeOut(BaseModel):
    resume_status: str
    resume_source: str
    resume_template_id: str
    resume_file_name: str | None
    resume_ready: bool
    markdown_preview: str
    facts: list[ResumeFactOut]
    document: dict[str, Any]
    download_path: str
    preview_path: str
    original_download_path: str | None


class ResumeMeResponse(BaseModel):
    data: ResumeMeOut


def _facts_out(facts: list[dict[str, Any]]) -> list[ResumeFactOut]:
    return [
        ResumeFactOut(
            kind=f.get("kind", "other"),
            value=f.get("value") or f.get("text") or "",
            source=f.get("source", "resume"),
            confirmed=bool(f.get("confirmed")),
            evidence=str(f.get("evidence") or ""),
            section=str(f.get("section") or f.get("kind", "other")).title(),
            text=f.get("value") or f.get("text") or "",
        )
        for f in normalize_facts(facts)
    ]


def _skills_from(facts: list[dict[str, Any]]) -> list[str]:
    return [
        f["value"]
        for f in normalize_facts(facts)
        if f.get("kind") in {"skill", "skills"} and f.get("confirmed") and f.get("source") != "ai_guessed"
    ]


def _me_out(candidate: Candidate) -> ResumeMeOut:
    md = candidate.resume_text or render_markdown(candidate, candidate.resume_document or {})
    return ResumeMeOut(
        resume_status=candidate.resume_status or "missing",
        resume_source=candidate.resume_source or "",
        resume_template_id=candidate.resume_template_id or "",
        resume_file_name=candidate.resume_file_name,
        resume_ready=candidate_has_ready_resume(candidate),
        markdown_preview=md[:4000],
        facts=_facts_out(candidate.resume_facts or []),
        document=candidate.resume_document or {},
        download_path="/api/v1/resumes/me/download?format=pdf",
        preview_path="/api/v1/resumes/me/preview",
        original_download_path=(
            "/api/v1/resumes/me/download?format=original"
            if candidate.resume_file_path
            else None
        ),
    )


@router.get("/resumes/templates")
def get_templates() -> dict[str, Any]:
    return {"data": list_templates()}


@router.get("/resumes/me", response_model=ResumeMeResponse)
def get_my_resume(candidate: Candidate = Depends(get_current_candidate)) -> ResumeMeResponse:
    return ResumeMeResponse(data=_me_out(candidate))


@router.get("/resumes/me/preview")
def preview_resume(candidate: Candidate = Depends(get_current_candidate)) -> HTMLResponse:
    return HTMLResponse(
        render_html(candidate, candidate.resume_document or {}),
        headers={
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": (
                "default-src 'none'; style-src 'unsafe-inline'; script-src 'none'; "
                "frame-ancestors 'none'"
            ),
        },
    )


@router.get("/resumes/me/download")
def download_resume(
    format: str = Query(default="md"),
    candidate: Candidate = Depends(get_current_candidate),
) -> Response:
    fmt = format.lower().strip()
    if fmt == "original":
        if not candidate.resume_file_path:
            raise HTTPException(status_code=404, detail="No original upload on file")
        content = load_resume_file(candidate.id, candidate.resume_file_path)
        name = _sanitize_filename(candidate.resume_file_name or Path(candidate.resume_file_path).name)
        return Response(
            content=content,
            media_type="application/octet-stream",
            headers={"Content-Disposition": f'attachment; filename="{name}"'},
        )
    if fmt == "html":
        body = render_html(candidate, candidate.resume_document or {})
        return Response(
            content=body.encode("utf-8"),
            media_type="text/html; charset=utf-8",
            headers={"Content-Disposition": 'attachment; filename="hireasian-resume.html"'},
        )
    if fmt == "pdf":
        md = candidate.resume_text or render_markdown(candidate, candidate.resume_document or {})
        if not md.strip():
            raise HTTPException(status_code=404, detail="Resume not ready to download")
        pdf = render_pdf_bytes(candidate, candidate.resume_document or {})
        return Response(
            content=pdf,
            media_type="application/pdf",
            headers={"Content-Disposition": 'attachment; filename="hireasian-resume.pdf"'},
        )
    md = candidate.resume_text or render_markdown(candidate, candidate.resume_document or {})
    if not md.strip():
        raise HTTPException(status_code=404, detail="Resume not ready to download")
    return PlainTextResponse(
        md,
        media_type="text/markdown; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="hireasian-resume.md"'},
    )


@router.post("/resumes", response_model=ResumeParseResponse)
async def upload_resume(
    file: UploadFile = File(...),
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> ResumeParseResponse:
    if not file.filename:
        raise HTTPException(status_code=422, detail="Missing filename")
    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_EXT:
        raise HTTPException(status_code=422, detail="Only PDF or DOCX (or txt/md) allowed")

    # Each upload runs the parser; 30 an hour is far above honest use.
    check_rate_limit(f"resume_upload:{candidate.id}", limit=30, window_seconds=3600)
    raw = await file.read(MAX_BYTES + 1)  # never pull an oversized upload fully into memory
    if len(raw) > MAX_BYTES:
        raise HTTPException(
            status_code=422,
            detail={"code": "too_large", "message": "File too large (max 5 MB)"},
        )

    stored_ref = store_resume_file(candidate.id, file.filename, raw)

    try:
        result = run_workflow(
            "cv.parse",
            key=f"cv:{candidate.id}:{Path(stored_ref).name}",
            input={
                "candidate_id": str(candidate.id),
                "filename": file.filename,
                "data": raw,
            },
        )
    except Exception as exc:
        from app.modules.analytics import capture

        capture(
            "resume_parse_finished",
            properties={"result": "unreadable", "error_type": type(exc).__name__},
        )
        raise HTTPException(
            status_code=422,
            detail={
                "code": "unreadable",
                "message": "Could not read this file. Try another PDF or Word doc, or answer questions.",
            },
        ) from exc

    text = result.text
    if not text.strip():
        from app.modules.analytics import capture

        capture("resume_parse_finished", properties={"result": "unreadable"})
        raise HTTPException(
            status_code=422,
            detail={
                "code": "unreadable",
                "message": "No text layer found — scanned PDFs need OCR later. Try another file or answer questions.",
            },
        )

    facts = normalize_facts([f.model_dump() for f in result.facts])
    candidate.resume_text = text
    candidate.resume_facts = facts
    candidate.resume_source = "upload"
    candidate.resume_file_path = stored_ref
    candidate.resume_file_name = _sanitize_filename(file.filename)
    candidate.resume_status = "draft"
    candidate.resume_template_id = ""
    skills = _skills_from(facts)
    profile = dict(candidate.profile or {})
    if skills:
        profile["skills"] = list({*profile.get("skills", []), *skills})[:20]
    candidate.profile = profile
    # Stay draft until the candidate confirms facts (PUT /resumes/facts).
    enqueue_outbox(
        session,
        event_type="profile.changed",
        aggregate_type="candidate",
        aggregate_id=str(candidate.id),
        payload={"candidate_id": str(candidate.id), "reason": "cv_parse"},
    )
    from app.modules.marketplace.events import emit_marketplace_event

    emit_marketplace_event(
        session,
        event_name="resume_uploaded",
        actor_type="candidate",
        actor_id=candidate.id,
        candidate_id=candidate.id,
        idempotency_key=f"resume_uploaded:{candidate.id}:{candidate.resume_file_name or 'upload'}",
        properties={"fact_count": len(facts)},
    )
    session.commit()

    from app.modules.analytics import capture

    fact_count = len(facts)
    partial = fact_count < 3
    capture(
        "resume_parse_finished",
        properties={"result": "partial" if partial else "ok", "fact_count": fact_count},
    )
    message = (
        "We only found a few lines — confirm what we got, or upload another file / answer questions."
        if partial
        else "Review each fact. AI-guessed lines are labeled — only confirmed facts go to employers."
    )
    return ResumeParseResponse(
        data=ResumeParseOut(
            facts=_facts_out(candidate.resume_facts or []),
            skills=skills,
            message=message,
            resume_status="partial" if partial else candidate.resume_status,
        )
    )


@router.post("/resumes/from-template", response_model=ResumeMeResponse)
def create_from_template(
    body: FromTemplateIn,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> ResumeMeResponse:
    tpl = get_template(body.template_id.strip().lower())
    if tpl is None:
        raise HTTPException(status_code=422, detail="Unknown template")

    experience = [e.model_dump() for e in body.experience if e.title.strip() or e.company.strip()]
    if not experience:
        raise HTTPException(status_code=422, detail="Add at least one role to continue")
    skills = [s.strip() for s in body.skills if s.strip()]
    if not skills and not body.summary.strip():
        raise HTTPException(status_code=422, detail="Add skills or a short summary to continue")

    document = {
        "summary": body.summary.strip(),
        "experience": experience,
        "education": [e.model_dump() for e in body.education if e.school.strip() or e.degree.strip()],
        "skills": skills,
        "projects": [p.model_dump() for p in body.projects if p.name.strip() or p.detail.strip()],
        "template_id": tpl["id"],
    }
    apply_document(candidate, document, source="template", template_id=tpl["id"])
    mark_ready_if_eligible(session, candidate, reason="from_template")
    session.commit()
    session.refresh(candidate)
    return ResumeMeResponse(data=_me_out(candidate))


@router.get("/resumes/facts", response_model=ResumeParseResponse)
def get_resume_facts(candidate: Candidate = Depends(get_current_candidate)) -> ResumeParseResponse:
    facts = normalize_facts(candidate.resume_facts or [])
    return ResumeParseResponse(
        data=ResumeParseOut(
            facts=_facts_out(facts),
            skills=_skills_from(facts),
            message="Stored resume facts",
            resume_status=candidate.resume_status or "missing",
        )
    )


class ResumeFactsPatch(BaseModel):
    facts: list[dict[str, Any]]


@router.delete("/resumes/me", response_model=ResumeMeResponse)
def delete_my_resume(
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> ResumeMeResponse:
    """Clear the candidate's master resume (file + facts). Does not delete the account."""
    delete_resume_file(candidate.id, candidate.resume_file_path)
    candidate.resume_text = None
    candidate.resume_facts = []
    candidate.resume_document = {}
    candidate.resume_file_path = None
    candidate.resume_file_name = None
    candidate.resume_status = "missing"
    candidate.resume_source = ""
    candidate.resume_template_id = ""
    candidate.resume_ready_at = None
    enqueue_outbox(
        session,
        event_type="profile.changed",
        aggregate_type="candidate",
        aggregate_id=str(candidate.id),
        payload={"candidate_id": str(candidate.id), "reason": "resume_deleted"},
    )
    session.commit()
    session.refresh(candidate)
    return ResumeMeResponse(data=_me_out(candidate))


@router.put("/resumes/facts", response_model=ResumeParseResponse)
def put_resume_facts(
    body: ResumeFactsPatch,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> ResumeParseResponse:
    cleaned = normalize_facts(body.facts)
    candidate.resume_facts = cleaned
    skills = _skills_from(cleaned)
    profile = dict(candidate.profile or {})
    profile["skills"] = skills
    candidate.profile = profile
    if candidate.resume_status == "missing":
        candidate.resume_status = "draft"
    mark_ready_if_eligible(session, candidate, reason="facts_confirmed")
    if candidate.resume_status != "ready":
        enqueue_outbox(
            session,
            event_type="profile.changed",
            aggregate_type="candidate",
            aggregate_id=str(candidate.id),
            payload={"candidate_id": str(candidate.id), "reason": "facts_confirmed"},
        )
    session.commit()
    return ResumeParseResponse(
        data=ResumeParseOut(
            facts=_facts_out(cleaned),
            skills=skills,
            message="Facts updated",
            resume_status=candidate.resume_status,
        )
    )

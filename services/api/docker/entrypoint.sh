#!/bin/sh
set -e

echo "OpenJobClaw API starting…"
echo "DATABASE_URL=$(echo "${DATABASE_URL:-unset}" | sed -E 's#://([^:/@]+):[^@]*@#://\1:***@#')"
echo "HIREASIAN_ENV=${HIREASIAN_ENV:-${ENV:-development}}"

# Fail closed in production before touching the database.
python - <<'PY'
from app.production_guard import validate_production_config
validate_production_config(exit_on_failure=True)
PY

# Schema: stamp bootstrap if needed, then alembic upgrade head, then create_all safety net
python - <<'PY'
from __future__ import annotations

from alembic import command
from alembic.config import Config
from sqlalchemy import inspect, text

from app.db import make_engine
from app.models import Base

cfg = Config("alembic.ini")
engine = make_engine()
insp = inspect(engine)
tables = set(insp.get_table_names())
job_cols = {c["name"] for c in insp.get_columns("jobs")} if "jobs" in tables else set()

with engine.begin() as conn:
    ver = None
    if "alembic_version" in tables:
        ver = conn.execute(text("SELECT version_num FROM alembic_version")).scalar()
    print(f"alembic_version={ver!r} tables={len(tables)} job_cols={len(job_cols)}")

    if ver is None and "jobs" in tables:
        # DB created via create_all historically — stamp to last revision that matches
        # pre-company_boards shape, then upgrade applies 0008+.
        board_cols = (
            {c["name"] for c in insp.get_columns("company_boards")}
            if "company_boards" in tables
            else set()
        )
        if "company_boards" not in tables:
            stamp_to = "20261202_0007"
        elif "fingerprint" not in job_cols:
            stamp_to = "20261202_0008"
        elif "discovery_source" not in board_cols:
            stamp_to = "20261202_0009"
        elif "location_confidence" not in job_cols:
            stamp_to = "20261202_0010"
        elif "ai_conversations" not in tables:
            stamp_to = "20261202_0011"
        elif "organizations" not in tables:
            stamp_to = "20261202_0012"
        else:
            stamp_to = "20261202_0013"
        print(f"bootstrapping alembic stamp -> {stamp_to}")
        command.stamp(cfg, stamp_to)

command.upgrade(cfg, "head")
print("alembic upgrade head: ok")

# Ensure any model-only tables exist (non-destructive)
Base.metadata.create_all(bind=engine)
print("metadata.create_all: ok")
PY

# Seed sample jobs (dev/lab bootstrap — curated skills, not JD-extracted).
# Never in production: they are fake postings linking to example.com.
case "$(echo "${HIREASIAN_ENV:-${ENV:-development}}" | tr '[:upper:]' '[:lower:]')" in
  production|prod) echo "demo job seed: skipped (production)"; SEED_DEMO=0 ;;
  *) SEED_DEMO=1 ;;
esac
[ "$SEED_DEMO" = "1" ] && python - <<'PY'
from uuid import uuid4, UUID
from datetime import datetime, timezone
from app.db import make_engine, SessionLocal
from app.models import Job
from app.modules.jobs.seed_skills import (
    STABLE_SEED_JOBS,
    resolve_seed_skills,
    seed_skills_raw_stamp,
    title_only_skill_backfill_allowed,
)
from sqlalchemy import select, func

assert title_only_skill_backfill_allowed() is False

engine = make_engine()
session = SessionLocal(bind=engine)
count = session.scalar(select(func.count()).select_from(Job)) or 0

stable_meta = {
    UUID("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"): {
        "location": "Remote",
        "desc": "Build APIs and data platforms with Python, FastAPI, SQL, and Redis.",
    },
    UUID("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"): {
        "location": "Singapore",
        "desc": "Own growth roadmaps, product metrics, A/B testing, and cross-functional delivery for health products.",
    },
    UUID("cccccccc-cccc-cccc-cccc-cccccccccccc"): {
        "location": "Singapore",
        "desc": "payments python sql roadmaps fintech",
    },
}
for jid, catalog in STABLE_SEED_JOBS.items():
    meta = stable_meta[jid]
    existing = session.get(Job, jid)
    if existing is None:
        session.add(
            Job(
                id=jid,
                source="seed",
                external_id=str(jid)[:8],
                title=catalog["title"],
                company_name=catalog["company"],
                location=meta["location"],
                apply_url=f"https://example.com/jobs/{jid.hex}",
                description_text=meta["desc"],
                skills=list(catalog["skills"]),
                preferred_skills=[],
                is_active=True,
                status="active",
                content_hash=str(uuid4()).replace("-", "") + "0" * 32,
                raw=seed_skills_raw_stamp(),
                fetched_at=datetime.now(timezone.utc),
            )
        )
    else:
        existing.skills = list(catalog["skills"])
        existing.preferred_skills = existing.preferred_skills or []
        existing.description_text = meta["desc"] or existing.description_text
        existing.is_active = True
        existing.status = "active"
        existing.raw = seed_skills_raw_stamp(existing.raw if isinstance(existing.raw, dict) else {})

extras = [
    ("Platform Engineer", "Harbor Labs", "Tokyo", "apis fastapi python redis", ["APIs", "FastAPI", "Python", "Redis"]),
    ("Product Designer", "Bamboo Health", "Remote Asia", "figma healthcare design", ["Figma", "Healthcare", "Design"]),
]
if count == 0:
    for title, company, loc, desc, skills in extras:
        session.add(
            Job(
                id=uuid4(),
                source="seed",
                external_id=str(uuid4())[:8],
                title=title,
                company_name=company,
                location=loc,
                apply_url="https://example.com/apply",
                description_text=desc,
                skills=skills,
                preferred_skills=[],
                is_active=True,
                status="active",
                content_hash=str(uuid4()).replace("-", "") + "0" * 32,
                raw=seed_skills_raw_stamp(),
                fetched_at=datetime.now(timezone.utc),
            )
        )

# Repair empty skills only for exact seed (title, company) — never title-only.
repaired = 0
for job in session.scalars(select(Job).where(Job.is_active.is_(True))).all():
    resolved = resolve_seed_skills(
        job_id=job.id,
        title=job.title,
        company_name=job.company_name,
        current_skills=job.skills if isinstance(job.skills, list) else None,
    )
    if resolved is None:
        continue
    # Stable IDs already set above; this path covers extras / older rows with empty skills.
    if isinstance(job.skills, list) and job.skills:
        continue
    job.skills = resolved
    job.raw = seed_skills_raw_stamp(job.raw if isinstance(job.raw, dict) else {})
    repaired += 1

session.commit()
print(
    f"seeded/updated stable jobs; repaired_empty_seed_skills={repaired}; "
    f"total jobs={session.scalar(select(func.count()).select_from(Job))}"
)
session.close()
PY

# Best-effort Typesense reindex into jobs_v2
python - <<'PY' || true
from app.db import make_engine, SessionLocal
from app.models import Job
from app.modules.search.jobs_index import reindex_jobs, COLLECTION
from sqlalchemy import select

session = SessionLocal(bind=make_engine())
jobs = list(session.scalars(select(Job).where(Job.is_active.is_(True))).all())
n = reindex_jobs(jobs)
print(f"typesense collection={COLLECTION} indexed={n}")
session.close()
PY

exec "$@"

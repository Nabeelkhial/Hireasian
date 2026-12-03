#!/bin/sh
set -e

echo "HireAsian API starting…"
echo "DATABASE_URL=${DATABASE_URL:-unset}"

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

# Seed sample jobs only when empty (dev bootstrap — not production marketplace supply)
python - <<'PY'
from uuid import uuid4
from datetime import datetime, timezone
from app.db import make_engine, SessionLocal
from app.models import Job
from sqlalchemy import select, func

engine = make_engine()
session = SessionLocal(bind=engine)
count = session.scalar(select(func.count()).select_from(Job)) or 0
if count == 0:
    samples = [
        ("Senior Product Manager, Payments", "Nova Fintech", "Singapore", "payments python sql roadmaps fintech"),
        ("Platform Engineer", "Harbor Labs", "Tokyo", "apis fastapi python redis"),
        ("Product Designer", "Bamboo Health", "Remote Asia", "figma healthcare design"),
    ]
    for title, company, loc, desc in samples:
        session.add(
            Job(
                id=uuid4(),
                source="greenhouse",
                external_id=str(uuid4())[:8],
                title=title,
                company_name=company,
                location=loc,
                apply_url="https://example.com/apply",
                description_text=desc,
                is_active=True,
                status="active",
                content_hash=str(uuid4()).replace("-", "") + "0" * 32,
                raw={},
                fetched_at=datetime.now(timezone.utc),
            )
        )
    session.commit()
    print(f"seeded {len(samples)} bootstrap jobs (empty DB only)")
else:
    print(f"jobs already present: {count}")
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

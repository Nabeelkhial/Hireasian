from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.candidate import Candidate
from app.platform.outbox import enqueue_outbox


def purge_due_candidates(session: Session, *, now: datetime | None = None) -> int:
    """Hard-delete candidates whose soft-delete window has elapsed."""
    stamp = now or datetime.now(timezone.utc)
    rows = session.scalars(
        select(Candidate).where(
            Candidate.deleted_at.is_not(None),
            Candidate.deletion_purge_at.is_not(None),
            Candidate.deletion_purge_at <= stamp,
        )
    ).all()
    for row in rows:
        cid = str(row.id)
        enqueue_outbox(
            session,
            event_type="candidate.purged",
            aggregate_type="candidate",
            aggregate_id=cid,
            payload={"candidate_id": cid},
        )
        # Scrub PII then delete row
        row.email = f"purged+{cid}@invalid.local"
        row.password_hash = None
        row.first = ""
        row.last = ""
        row.phone = ""
        row.profile = {}
        row.resume_text = None
        row.resume_facts = []
        row.resume_document = {}
        from app.api.v1.resumes import delete_resume_file

        delete_resume_file(row.id, row.resume_file_path)  # was left on disk before
        row.resume_file_path = None
        row.resume_file_name = None
        session.delete(row)
    if rows:
        session.commit()
    return len(rows)

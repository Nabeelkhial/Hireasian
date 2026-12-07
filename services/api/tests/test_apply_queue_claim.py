import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.models import Base, Job
from app.models.application import Application
from app.modules.autonomous_apply.queue import claim_batch


def _job(s):
    j = Job(id=uuid.uuid4(), source="greenhouse", external_id=uuid.uuid4().hex[:8], title="T",
            company_name="C", apply_url="https://x", content_hash="0" * 64, is_active=True)
    s.add(j)
    return j


def _app(s, owner, status, *, age_min=0):
    job = _job(s)
    row = Application(id=uuid.uuid4(), device_id=owner, job_id=job.id, mode="full", status=status,
                      application_mode="autonomous")
    s.add(row)
    s.flush()
    row.updated_at = datetime.now(timezone.utc) - timedelta(minutes=age_min)
    return row


def test_claim_marks_preparing_one_per_owner_and_reclaims_stale_only():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    s = Session(engine)
    a1 = _app(s, "u1", "queued", age_min=5)
    a2 = _app(s, "u1", "queued", age_min=4)        # same owner: waits a tick
    stale = _app(s, "u2", "preparing", age_min=30)  # dead worker's claim
    fresh = _app(s, "u3", "preparing", age_min=1)   # live worker's claim
    sub = _app(s, "u4", "submitting", age_min=60)   # never reclaimed
    s.commit()

    claimed = set(claim_batch(s, limit=5))
    assert claimed == {a1.id, stale.id}
    s.expire_all()
    assert s.get(Application, a1.id).status == "preparing"
    assert s.get(Application, a2.id).status == "queued"
    assert fresh.id not in claimed and sub.id not in claimed
    # Second tick: a1 is now claimed (fresh), so u1's other row goes next.
    assert claim_batch(s, limit=5) == [a2.id]

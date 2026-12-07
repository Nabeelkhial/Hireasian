from types import SimpleNamespace

from app.modules.autonomous_apply import throttle


def test_employer_caps_and_breaker(monkeypatch):
    monkeypatch.setattr(throttle, "redis_client", lambda: None)
    monkeypatch.setenv("APPLY_EMPLOYER_PER_HOUR", "2")
    monkeypatch.setenv("APPLY_EMPLOYER_PER_DAY", "3")
    throttle.reset_local()
    acme = SimpleNamespace(company_board_id=None, company_name="Acme")
    t = 1_000_000 * 3600.0 + 10  # 10 s into an hour

    assert throttle.take_slot(acme, now=t) == 0
    assert throttle.take_slot(acme, now=t) == 0
    assert throttle.take_slot(acme, now=t) == 3590          # hourly cap: wait for next hour
    assert throttle.take_slot(acme, now=t + 3600) == 0      # next hour, day count now 3
    assert throttle.take_slot(acme, now=t + 7200) > 3590    # daily cap reached
    throttle.release_slot(acme, now=t + 3600)
    assert throttle.take_slot(acme, now=t + 3600) == 0      # released slot is reusable

    other = SimpleNamespace(company_board_id=None, company_name="Other")
    assert throttle.take_slot(other, now=t) == 0            # caps are per employer
    assert not throttle.breaker_open(acme)
    throttle.trip_breaker(acme)
    assert throttle.breaker_open(acme) and not throttle.breaker_open(other)


def test_no_consent_swipe_goes_to_finish_these(monkeypatch):
    import uuid

    from sqlalchemy import create_engine
    from sqlalchemy.orm import Session

    from app.models import Base, Candidate, Job
    from app.modules.autonomous_apply import orchestrator

    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    s = Session(engine)
    cand = Candidate(id=uuid.uuid4(), auth_sub="u1", email="a@b.c", first="A", last="B",
                     application_mode="autonomous")
    job = Job(id=uuid.uuid4(), source="lever", external_id="x", title="T", company_name="C",
              apply_url="https://jobs.lever.co/c/x", content_hash="0" * 64, is_active=True)
    s.add_all([cand, job])
    s.flush()

    def reasons(r):
        return lambda *a, **k: {"eligible": False, "reasons": r, "adapter_id": None, "fallback": None}

    monkeypatch.setattr(orchestrator, "evaluate", reasons(["consent_missing_or_revoked"]))
    out = orchestrator.enqueue_from_swipe(s, candidate=cand, job_id=job.id, decision="interested")
    assert out["handoff"] and out["status"] == "requires_human"
    row = s.get(orchestrator.Application, uuid.UUID(out["application_id"]))
    assert row.snapshot["email"] == "a@b.c" and row.execution["handoff_reasons"] == ["consent_missing_or_revoked"]

    # Hard blockers (job gone, résumé missing) are not handed off.
    job2 = Job(id=uuid.uuid4(), source="lever", external_id="y", title="T", company_name="C",
               apply_url="https://x", content_hash="1" * 64, is_active=False)
    s.add(job2)
    s.flush()
    monkeypatch.setattr(orchestrator, "evaluate", reasons(["consent_missing_or_revoked", "job_inactive"]))
    out = orchestrator.enqueue_from_swipe(s, candidate=cand, job_id=job2.id, decision="interested")
    assert out["reason"] == "ineligible"

import uuid
from types import SimpleNamespace

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.models import Base, Candidate  # noqa: F401
from app.models.screening_answer import CandidateScreeningAnswer
from app.modules.autonomous_apply.adapters import browser_form as bf
from app.modules.llm import provider


def test_qwen_answer_cached_per_question_and_sensitive_never_asked(monkeypatch):
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    s = Session(engine)
    cand = Candidate(id=uuid.uuid4(), auth_sub="u1", email="a@b.c", first="A", last="B",
                     resume_facts=[{"kind": "skill", "value": "Python", "confirmed": True}])
    s.add(cand)
    s.flush()
    job = SimpleNamespace(title="Engineer", company_name="Acme")
    calls = []

    def fake_llm(**kw):
        calls.append(kw["user_prompt"])
        return {"status": "ok", "text": "I build Python services."}

    monkeypatch.setattr(provider, "try_complete_llm", fake_llm)
    # A new draft is saved but held: nothing AI-written is sent before the candidate approves it.
    drafted: list[str] = []
    assert bf.free_text_answer(s, cand, job, "Why this role? *", drafted) is None
    assert bf.free_text_answer(s, cand, job, "why this role", drafted) is None
    assert len(calls) == 1 and "Python" in calls[0] and len(drafted) == 2
    row = s.query(CandidateScreeningAnswer).one()
    assert row.source == "ai_draft" and row.answer_value == "I build Python services."
    # Approving (the app saves it as the candidate's own answer) releases it for every later form.
    row.source = "user_verified"
    assert bf.free_text_answer(s, cand, job, "Why this role?") == "I build Python services."

    assert bf.free_text_answer(s, cand, job, "Do you require visa sponsorship?") is None
    monkeypatch.setattr(provider, "try_complete_llm", lambda **kw: {"status": "blocked"})
    assert bf.free_text_answer(s, cand, job, "Describe a project") is None  # no key -> hand-off
    assert len(calls) == 1

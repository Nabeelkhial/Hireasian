from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient

from app.db import get_session
from app.main import app
from app.models import Application, Base, Candidate, Job, Swipe  # noqa: F401
from app.platform.outbox import Outbox

engine = create_engine(
    "sqlite+pysqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base.metadata.create_all(engine)


def override_get_session():
    session = TestingSession()
    try:
        yield session
    finally:
        session.close()


app.dependency_overrides[get_session] = override_get_session
client = TestClient(app)


def test_resume_upload_parses_md_with_source_tags():
    app.dependency_overrides[get_session] = override_get_session
    session = TestingSession()
    for model in (Outbox, Application, Candidate):
        for row in session.scalars(select(model)).all():
            session.delete(row)
    session.commit()
    session.close()

    reg = client.post(
        "/api/v1/auth/register",
        json={"email": "cv@example.com", "password": "password1", "first": "CV"},
    )
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    cv = """# Aisha Khan
Product Manager
aisha@example.com
+65 9123 4567

## Experience
Senior PM, Payments - 2020 - Present
Built roadmaps and APIs for fintech.

## Skills
Python, SQL, stakeholder management
National University of Singapore, BSc
""".encode()
    r = client.post(
        "/api/v1/resumes",
        headers=headers,
        files={"file": ("cv.md", cv, "text/markdown")},
    )
    assert r.status_code == 200, r.text
    data = r.json()["data"]
    assert data["facts"]
    sources = {f["source"] for f in data["facts"]}
    assert "resume" in sources
    assert all("confirmed" in f for f in data["facts"])
    assert any(f["kind"] == "skill" for f in data["facts"])

    session = TestingSession()
    events = session.scalars(select(Outbox).where(Outbox.event_type == "profile.changed")).all()
    assert len(events) >= 1
    session.close()

    deleted = client.delete("/api/v1/resumes/me", headers=headers)
    assert deleted.status_code == 200, deleted.text
    me = deleted.json()["data"]
    assert me["resume_status"] == "missing"
    again = client.get("/api/v1/resumes/me", headers=headers)
    assert again.status_code == 200
    assert again.json()["data"]["resume_status"] == "missing"


def test_resume_upload_rejects_oversized_and_rate_limits(monkeypatch):
    from app.modules.rate_limit import reset_rate_limits

    monkeypatch.delenv("HIREASIAN_DISABLE_RATE_LIMIT", raising=False)

    app.dependency_overrides[get_session] = override_get_session
    reset_rate_limits()
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": "big@example.com", "password": "password1", "first": "Big"},
    )
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    big = b"a" * (5 * 1024 * 1024 + 10)
    r = client.post("/api/v1/resumes", headers=headers, files={"file": ("cv.md", big, "text/markdown")})
    assert r.status_code == 422 and r.json()["detail"]["code"] == "too_large"

    codes = [
        client.post("/api/v1/resumes", headers=headers, files={"file": ("cv.md", big, "text/markdown")}).status_code
        for _ in range(30)
    ]
    assert codes[-1] == 429 and codes[0] == 422
    reset_rate_limits()


def test_parser_reads_common_layouts_found_by_eval():
    # Found by evals/resume_parse_eval.py: these headings, date styles and the
    # "Company" line above "Title, dates" were dropped or misread.
    from app.services.resume_parse import parse_resume_text

    facts = parse_resume_text(
        "Wei Chen\nEmployment History\nDBS Bank\nSenior Engineer, 01/2021 - Current\n- Led reporting.\n"
        "Shopee\nEngineer, March 2019 to December 2020\n- Cut manual work.\n"
        "Academic Background\nB.Sc. Computer Science, NUS, 2018\nSkills & Tools\nPython • SQL"
    )
    roles = [f.value for f in facts if f.kind == "role" and f.confirmed]
    assert len(roles) == 2 and "DBS Bank" in roles[0] and "Shopee" in roles[1]
    assert {f.value for f in facts if f.kind == "skill"} == {"Python", "SQL"}
    assert any(f.kind == "degree" for f in facts)

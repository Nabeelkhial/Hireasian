from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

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
# Outbox table
Outbox.__table__.create(bind=engine, checkfirst=True)


def override_get_session():
    session = TestingSession()
    try:
        yield session
    finally:
        session.close()


app.dependency_overrides[get_session] = override_get_session
client = TestClient(app)


def _clear():
    session = TestingSession()
    for model in (Outbox, Application, Candidate, Job, Swipe):
        for row in session.scalars(select(model)).all():
            session.delete(row)
    session.commit()
    session.close()


def _auth(email: str = "resume@example.com") -> dict[str, str]:
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "password1", "first": "Res", "last": "Ume"},
    )
    if reg.status_code == 409:
        reg = client.post("/api/v1/auth/login", json={"email": email, "password": "password1"})
    return {"Authorization": f"Bearer {reg.json()['access_token']}"}


def test_templates_list():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    r = client.get("/api/v1/resumes/templates")
    assert r.status_code == 200
    ids = {t["id"] for t in r.json()["data"]}
    assert ids == {"classic", "product", "engineering", "creative"}


def test_from_template_ready_and_download():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    headers = _auth("tpl@example.com")
    r = client.post(
        "/api/v1/resumes/from-template",
        headers=headers,
        json={
            "template_id": "product",
            "summary": "PM who ships payments products",
            "experience": [
                {
                    "title": "Product Manager",
                    "company": "Nova",
                    "dates": "2021 – Present",
                    "bullets": ["Shipped checkout", "Led roadmap"],
                }
            ],
            "education": [{"school": "NUS", "degree": "BSc", "year": "2018"}],
            "skills": ["SQL", "Roadmaps"],
            "projects": [],
        },
    )
    assert r.status_code == 200, r.text
    data = r.json()["data"]
    assert data["resume_ready"] is True
    assert data["resume_status"] == "ready"
    assert data["resume_template_id"] == "product"

    dl = client.get("/api/v1/resumes/me/download?format=md", headers=headers)
    assert dl.status_code == 200
    assert "Product Manager" in dl.text
    assert "SQL" in dl.text

    pdf = client.get("/api/v1/resumes/me/download?format=pdf", headers=headers)
    assert pdf.status_code == 200
    assert pdf.headers["content-type"].startswith("application/pdf")
    assert pdf.content[:4] == b"%PDF"
    assert b"Product Manager" in pdf.content or b"Product" in pdf.content

    me = client.get("/api/v1/resumes/me", headers=headers)
    assert me.json()["data"]["download_path"].endswith("format=pdf")

    html = client.get("/api/v1/resumes/me/preview", headers=headers)
    assert html.status_code == 200
    assert "OpenJobClaw" in html.text or "Product Manager" in html.text


def test_upload_confirm_ready():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    headers = _auth("up@example.com")
    cv = """# Res Ume
Product Manager
res@example.com

## Experience
Senior PM, Payments - 2020 - Present
Built roadmaps and APIs for fintech.

## Skills
Python, SQL, stakeholder management
National University of Singapore, BSc
""".encode()
    up = client.post(
        "/api/v1/resumes",
        headers=headers,
        files={"file": ("cv.md", cv, "text/markdown")},
    )
    assert up.status_code == 200, up.text
    assert up.json()["data"]["resume_status"] == "draft"
    facts = up.json()["data"]["facts"]
    # Confirm all
    for f in facts:
        f["confirmed"] = True
    put = client.put("/api/v1/resumes/facts", headers=headers, json={"facts": facts})
    assert put.status_code == 200
    assert put.json()["data"]["resume_status"] == "ready"


def test_apply_requires_ready_resume():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    headers = _auth("gate@example.com")
    client.post("/api/v1/entitlements/plan", headers=headers, json={"plan": "yearly"})

    session = TestingSession()
    import uuid
    from datetime import datetime, timezone

    from app.models.job import Job

    jid = uuid.uuid4()
    session.add(
        Job(
            id=jid,
            source="greenhouse",
            external_id="g1",
            title="PM",
            company_name="X",
            location="SG",
            apply_url="https://example.com",
            description_text="sql",
            is_active=True,
            content_hash="b" * 64,
            raw={},
            fetched_at=datetime.now(timezone.utc),
        )
    )
    session.commit()
    session.close()

    denied = client.post(
        "/api/v1/applications",
        headers=headers,
        json={"job_id": str(jid), "mode": "quick"},
    )
    assert denied.status_code == 422
    assert "resume" in denied.json()["detail"].lower()

    # Make resume ready
    client.post(
        "/api/v1/resumes/from-template",
        headers=headers,
        json={
            "template_id": "classic",
            "summary": "Builder",
            "experience": [{"title": "Eng", "company": "Y", "dates": "2020", "bullets": ["Built"]}],
            "skills": ["Python"],
            "education": [],
            "projects": [],
        },
    )
    ok = client.post(
        "/api/v1/applications",
        headers=headers,
        json={"job_id": str(jid), "mode": "quick"},
    )
    assert ok.status_code == 200, ok.text

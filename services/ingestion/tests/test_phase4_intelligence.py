import uuid
from dataclasses import replace

from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session

from app.models.company_board import CompanyBoard  # noqa: F401
from app.models.ingestion_sync_run import IngestionSyncRun  # noqa: F401
from app.models.job import Base, Job
from app.models.job_source import JobSource
from hireasian_ingestion.enrichment import (
    classify_seniority,
    enrich_job,
    normalize_location_parts,
    parse_salary,
)
from hireasian_ingestion.fingerprint import (
    content_fingerprint,
    normalize_title,
    title_token_jaccard,
)
from hireasian_ingestion.normalize import NormalizedJob, content_hash_for
from hireasian_ingestion.quality import assess_job_quality
from hireasian_ingestion.urls import normalize_url
from hireasian_ingestion.upsert import upsert_jobs


def _session() -> Session:
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    return Session(engine)


def _job(
    *,
    source: str = "greenhouse",
    external_id: str = "1",
    title: str = "Senior Backend Engineer",
    company: str = "Acme",
    location: str | None = "Singapore",
    url: str = "https://boards.greenhouse.io/acme/jobs/1",
    description: str | None = "Build APIs for Asia markets with Python and FastAPI.",
) -> NormalizedJob:
    digest = content_hash_for(
        title=title,
        company_name=company,
        location=location,
        apply_url=url,
        description_text=description,
    )
    return NormalizedJob(
        source=source,
        external_id=external_id,
        title=title,
        company_name=company,
        location=location,
        apply_url=url,
        source_url=url,
        description_text=description,
        is_active=True,
        content_hash=digest,
        raw={"id": external_id},
    )


def test_url_normalization_strips_tracking():
    a = normalize_url("https://WWW.Example.com/jobs/1/?utm_source=x&gh_src=y&id=keep")
    b = normalize_url("https://example.com/jobs/1?id=keep")
    assert a == b
    assert a is not None
    assert "utm_source" not in a


def test_exact_duplicate_same_source():
    session = _session()
    job = _job()
    first = upsert_jobs(session, [job])
    second = upsert_jobs(session, [job])
    assert first.inserted == 1
    assert second.inserted == 0
    assert second.skipped + second.updated >= 1
    assert session.scalar(select(func.count()).select_from(Job)) == 1
    assert session.scalar(select(func.count()).select_from(JobSource)) == 1


def test_cross_source_duplicate_merges_via_canonical_url():
    session = _session()
    url = "https://example.com/jobs/shared-role"
    gh = _job(source="greenhouse", external_id="gh-1", url=url)
    lever = _job(source="lever", external_id="lev-1", url=url + "?utm_campaign=board")
    upsert_jobs(session, [gh])
    result = upsert_jobs(session, [lever])
    assert result.jobs_merged == 1
    assert session.scalar(select(func.count()).select_from(Job)) == 1
    assert session.scalar(select(func.count()).select_from(JobSource)) == 2


def test_fingerprint_duplicate_same_company():
    session = _session()
    a = _job(source="greenhouse", external_id="a", url="https://a.example/jobs/1")
    # Different URL, identical content → fingerprint merge
    b = _job(source="ashby", external_id="b", url="https://b.example/jobs/2")
    assert content_fingerprint(
        title=a.title,
        company_name=a.company_name,
        location=a.location,
        description=a.description_text,
    ) == content_fingerprint(
        title=b.title,
        company_name=b.company_name,
        location=b.location,
        description=b.description_text,
    )
    upsert_jobs(session, [a])
    result = upsert_jobs(session, [b])
    assert result.jobs_merged == 1
    assert session.scalar(select(func.count()).select_from(Job)) == 1


def test_similar_titles_different_roles_not_merged():
    session = _session()
    a = _job(
        external_id="1",
        title="Senior Backend Engineer",
        url="https://example.com/jobs/be",
        description="Own API platform services.",
    )
    b = _job(
        external_id="2",
        title="Senior Frontend Engineer",
        url="https://example.com/jobs/fe",
        description="Own design system and React apps.",
    )
    upsert_jobs(session, [a, b])
    assert session.scalar(select(func.count()).select_from(Job)) == 2
    assert title_token_jaccard(a.title, b.title) < 0.85 or normalize_title(a.title) != normalize_title(
        b.title
    )


def test_near_duplicate_flag_without_forced_merge():
    session = _session()
    a = _job(
        external_id="1",
        title="Product Designer",
        url="https://example.com/jobs/pd-1",
        description="Design hiring flows for candidates across Asia markets daily.",
    )
    b = _job(
        external_id="2",
        title="Product Designer II",
        url="https://example.com/jobs/pd-2",
        description="Different requisition for enterprise design work in Dubai office.",
    )
    upsert_jobs(session, [a])
    result = upsert_jobs(session, [b])
    # Near-dup may set group id but should not collapse to one job solely on title
    assert session.scalar(select(func.count()).select_from(Job)) == 2
    assert result.jobs_merged == 0


def test_quarantine_missing_title_and_scam():
    bad = assess_job_quality(
        title="",
        company_name="Acme",
        apply_url="https://example.com/x",
        description="ok",
    )
    assert bad.quarantine is True

    scam = assess_job_quality(
        title="Easy Money",
        company_name="X",
        apply_url="https://example.com/x",
        description="Send crypto to start. Whatsapp only.",
    )
    assert scam.quarantine is True
    assert "scam_signals" in scam.issues

    session = _session()
    job = _job(title="ok", description="Send crypto now whatsapp only for onboarding.")
    # Force scam text into description
    job = replace(
        job,
        description_text="Guaranteed income send crypto. Whatsapp only.",
        content_hash="z" * 64,
    )
    result = upsert_jobs(session, [job])
    assert result.quarantined == 1
    row = session.scalar(select(Job))
    assert row is not None
    assert row.status == "quarantined"
    assert row.is_active is False


def test_missing_optional_fields_not_quarantined():
    q = assess_job_quality(
        title="Engineer",
        company_name="Acme",
        apply_url="https://example.com/jobs/1",
        description=None,
    )
    assert q.quarantine is False
    assert "empty_description" in q.issues


def test_salary_and_location_enrichment():
    lo, hi, cur, period = parse_salary("Salary $120,000 - $160,000 per year")
    assert lo == 120000
    assert hi == 160000
    assert cur == "USD"
    assert period == "YEAR"

    country, code, city, region = normalize_location_parts("Dubai, UAE")
    assert code == "AE"
    assert classify_seniority("Senior Software Engineer") == "senior"

    enriched = enrich_job(
        title="Senior Python Engineer (Remote)",
        company_name="Acme",
        location="Singapore",
        description="Use Python FastAPI AWS. Remote worldwide.",
    )
    assert enriched.country_code == "SG"
    assert enriched.workplace_type == "remote"
    assert "python" in enriched.skills
    assert enriched.extraction_version.startswith("det-")


def test_multi_source_expiry_keeps_canonical_alive():
    session = _session()
    board_a = uuid.uuid4()
    board_b = uuid.uuid4()
    url = "https://example.com/jobs/shared"
    a = replace(_job(source="greenhouse", external_id="g1", url=url), company_board_id=board_a)
    b = replace(_job(source="lever", external_id="l1", url=url), company_board_id=board_b)
    upsert_jobs(session, [a, b])
    assert session.scalar(select(func.count()).select_from(Job)) == 1

    # Expire only greenhouse board observations
    result = upsert_jobs(session, [], expire_missing_for_board=board_a, miss_threshold=1)
    job = session.scalar(select(Job))
    assert job is not None
    # Lever source still active → canonical stays active
    lever_src = session.scalar(
        select(JobSource).where(JobSource.source == "lever", JobSource.source_job_id == "l1")
    )
    assert lever_src is not None
    assert lever_src.is_active_on_source is True
    assert job.is_active is True
    assert result.expired == 0


def test_reactivation_after_expiry():
    session = _session()
    job = _job()
    upsert_jobs(session, [job])
    row = session.scalar(select(Job))
    assert row is not None
    row.is_active = False
    row.status = "expired"
    session.commit()

    result = upsert_jobs(session, [job])
    assert result.reactivated == 1
    row = session.scalar(select(Job))
    assert row is not None
    assert row.is_active is True
    assert row.status == "active"


def test_parse_salary_single_figure_needs_pay_signal():
    from hireasian_ingestion.enrichment import parse_salary

    assert parse_salary("USD 120k+") == (120000.0, None, "USD", "YEAR")
    assert parse_salary("From $120,000") == (120000.0, None, "USD", "YEAR")
    assert parse_salary("$45/hour") == (45.0, 45.0, "USD", "HOUR")
    assert parse_salary("$90k+ base, $1M equity pool")[0] == 90000.0
    for noise in ("We raised $2M", "$150,000", "$5 coffee", "Series A $12.5 million"):
        assert parse_salary(noise) == (None, None, None, None), noise


def test_parse_salary_four_digit_monthly_amounts():
    from hireasian_ingestion.enrichment import parse_salary

    assert parse_salary("SGD 8,000 - 10,000 per month") == (8000.0, 10000.0, "SGD", "MONTH")
    assert parse_salary("$5000 - $7000 a month") == (5000.0, 7000.0, "USD", "MONTH")
    assert parse_salary("$5,000 per month") == (5000.0, 5000.0, "USD", "MONTH")
    assert parse_salary("We raised $1-2M") == (None, None, None, None)

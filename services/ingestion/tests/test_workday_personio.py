import httpx
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.models.company_board import CompanyBoard
from app.models.job import Base, Job
from hireasian_ingestion.adapters import BoardRef
from hireasian_ingestion.adapters.personio import PersonioAdapter, feed_host
from hireasian_ingestion.adapters.workday import WorkdayAdapter, resolve_endpoint
from hireasian_ingestion import sync as sync_mod


def _posting(i):
    return {"title": f"Engineer {i}", "externalPath": f"/job/Singapore/Engineer_R{i:04d}", "locationsText": "Singapore"}


def test_workday_paginates_retries_429_and_dedupes():
    calls = []

    def handler(request: httpx.Request) -> httpx.Response:
        body = __import__("json").loads(request.content)
        calls.append(body["offset"])
        if len(calls) == 2:  # first try of page 2 is rate-limited
            return httpx.Response(429, headers={"retry-after": "1"})
        if body["offset"] == 0:
            return httpx.Response(200, json={"total": 25, "jobPostings": [_posting(i) for i in range(20)]})
        return httpx.Response(200, json={"jobPostings": [_posting(i) for i in range(19, 25)]})

    adapter = WorkdayAdapter(httpx.Client(transport=httpx.MockTransport(handler)), sleep=lambda s: None)
    jobs = adapter.fetch_normalized(BoardRef("workday", "acme/wd5/Careers", "Acme"))
    assert calls == [0, 20, 20]
    assert len(jobs) == 25  # posting 19 appeared twice, kept once
    assert jobs[0].apply_url == "https://acme.wd5.myworkdayjobs.com/Careers/job/Singapore/Engineer_R0000"


def test_workday_endpoint_from_myworkdaysite_careers_url():
    ep = resolve_endpoint(BoardRef("workday", "x/wd3/Ext", "X", "https://wd3.myworkdaysite.com/recruiting/x/Ext"))
    assert ep.api == "https://wd3.myworkdaysite.com/wday/cxs/x/Ext/jobs"
    assert ep.job_base == "https://wd3.myworkdaysite.com/recruiting/x/Ext"


FEED = """<?xml version="1.0" encoding="UTF-8"?>
<workzag-jobs>
  <position><id>123</id><name>Backend Engineer</name><office>Berlin</office>
    <additionalOffices><office>Munich</office><office>Berlin</office></additionalOffices>
    <jobDescriptions><jobDescription><name>About</name><value><![CDATA[<p>Build <b>APIs</b></p>]]></value></jobDescription></jobDescriptions>
    <createdAt>2026-11-01T10:00:00+00:00</createdAt></position>
  <position><id>abc</id><name>Bad id</name></position>
</workzag-jobs>"""


def test_personio_parses_feed_and_region_host():
    seen = []

    def handler(request):
        seen.append(str(request.url))
        return httpx.Response(200, text=FEED)

    jobs = PersonioAdapter(httpx.Client(transport=httpx.MockTransport(handler))).fetch_normalized(
        BoardRef("personio", "acme@com", "Acme")
    )
    assert seen == ["https://acme.jobs.personio.com/xml"]
    assert len(jobs) == 1
    j = jobs[0]
    assert (j.title, j.location, j.apply_url) == ("Backend Engineer", "Berlin, Munich", "https://acme.jobs.personio.com/job/123")
    assert "Build APIs" in j.description_text
    assert feed_host("acme") == "acme.jobs.personio.de"


def test_unchanged_board_skips_upsert_but_refreshes_fetched_at(monkeypatch):
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    session = Session(engine)
    board = CompanyBoard(company_name="Acme", provider="personio", board_identifier="acme", metadata_json={})
    session.add(board)
    session.commit()

    adapter = PersonioAdapter(httpx.Client(transport=httpx.MockTransport(lambda r: httpx.Response(200, text=FEED))))
    monkeypatch.setattr(sync_mod, "get_adapter", lambda provider: adapter)

    first = sync_mod.sync_board(session, board)
    assert first.ok and not first.unchanged and first.upsert.inserted == 1
    before = session.scalar(select(Job.fetched_at))

    second = sync_mod.sync_board(session, board)
    assert second.ok and second.unchanged and second.upsert is None
    session.expire_all()
    assert session.scalar(select(Job.fetched_at)) >= before


def test_workable_widget_parse():
    from hireasian_ingestion.adapters import get_adapter
    from hireasian_ingestion.adapters.workable import WorkableAdapter

    payload = {"name": "Acme", "jobs": [
        {"title": "Engineer", "shortcode": "AB12", "url": "https://apply.workable.com/j/AB12",
         "application_url": "https://apply.workable.com/j/AB12/apply", "telecommuting": True,
         "description": "<p>Build <b>things</b></p>",
         "locations": [{"city": "Tokyo", "region": "Tokyo", "country": "Japan"}]},
        {"title": "", "shortcode": "NOPE"},
    ]}

    def handler(request):
        assert request.url.path == "/api/v1/widget/accounts/acme"
        assert request.url.params["details"] == "true"
        return httpx.Response(200, json=payload)

    client = httpx.Client(transport=httpx.MockTransport(handler))
    jobs = WorkableAdapter(client).fetch_normalized(BoardRef("workable", "acme", "Acme"))
    assert [j.external_id for j in jobs] == ["AB12"]
    assert jobs[0].location == "Tokyo, Tokyo, Japan; Remote"
    assert jobs[0].description_text == "Build things"
    assert jobs[0].apply_url.endswith("/apply")
    assert isinstance(get_adapter("workable"), WorkableAdapter)

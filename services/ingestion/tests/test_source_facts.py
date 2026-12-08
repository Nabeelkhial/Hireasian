from datetime import datetime, timezone

from hireasian_ingestion.enrichment import department_of, enrich_job, posted_at, source_workplace


def test_source_facts_per_provider():
    gh = {"first_published": "2026-07-16T13:01:37-04:00", "departments": [{"name": "Sales"}]}
    lever = {"createdAt": 1794512347400, "categories": {"department": "GC", "team": "Ops"}, "workplaceType": "onsite"}
    ashby = {"publishedAt": "2026-10-15T12:51:32.894+00:00", "department": "Sales", "workplaceType": "Remote",
             "compensation": {"compensationTierSummary": "€65K – €80K"}}
    assert posted_at(gh).astimezone(timezone.utc).hour == 17
    assert posted_at(lever).year == 2026
    assert posted_at({"createdAt": "not a date"}) is None
    wd = posted_at({"postedOn": "Posted 30+ Days Ago"})
    assert 29 <= (datetime.now(timezone.utc) - wd).days <= 30
    assert posted_at({"postedOn": "Posted Today"}).date() == datetime.now(timezone.utc).date()
    assert [department_of(r) for r in (gh, lever, ashby, {})] == ["Sales", "GC", "Sales", None]
    assert (source_workplace(lever), source_workplace(ashby), source_workplace({})) == ("onsite", "remote", None)
    e = enrich_job(title="AE", company_name="X", location="Berlin", description=None, raw=ashby)
    assert (e.salary_min, e.salary_max) == (65000, 80000)


def test_salary_needs_currency_and_sane_units():
    from hireasian_ingestion.enrichment import parse_salary

    assert parse_salary("Ideal for ages 18-27 in a team of 10-12")[0] is None
    assert parse_salary("$50-75")[0] is None
    assert parse_salary("$18 - $27 per hour") == (18, 27, "USD", "HOUR")
    assert parse_salary("Salary €65,000 – €80,000")[:2] == (65000, 80000)
    assert parse_salary("$120k-$150k")[:2] == (120000, 150000)

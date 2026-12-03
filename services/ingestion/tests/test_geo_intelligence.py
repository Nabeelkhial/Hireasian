"""Geographic intelligence — never invent HQ-as-location; unknown is valid."""

from __future__ import annotations

from hireasian_ingestion.geo import enrich_geography, extract_remote_eligibility


def test_pakistan_city():
    g = enrich_geography(location="Karachi, Pakistan")
    assert g.country_code == "PK"
    assert g.city and "Karachi" in g.city
    assert g.location_confidence >= 50


def test_uae_alias_and_city():
    g = enrich_geography(location="Dubai, UAE")
    assert g.country_code == "AE"
    assert g.city and "Dubai" in g.city


def test_gcc_cities():
    for loc, code in (
        ("Riyadh, Saudi Arabia", "SA"),
        ("Doha, Qatar", "QA"),
        ("Manama, Bahrain", "BH"),
        ("Kuwait City, Kuwait", "KW"),
        ("Muscat, Oman", "OM"),
    ):
        g = enrich_geography(location=loc)
        assert g.country_code == code, loc


def test_singapore_malaysia_india_philippines():
    for loc, code in (
        ("Singapore", "SG"),
        ("Kuala Lumpur, Malaysia", "MY"),
        ("Bengaluru, India", "IN"),
        ("Manila, Philippines", "PH"),
    ):
        g = enrich_geography(location=loc)
        assert g.country_code == code, loc


def test_remote_worldwide():
    g = enrich_geography(
        location="Remote",
        title="Engineer",
        description="Fully remote worldwide. Work from anywhere.",
    )
    assert g.workplace_type == "remote"
    assert g.remote_scope == "worldwide"
    assert g.country_code is None  # unknown physical location is valid


def test_remote_country_list():
    scope, codes = extract_remote_eligibility(
        "Remote: Pakistan, UAE, Singapore, India"
    )
    assert scope == "country_list"
    assert codes is not None
    assert "PK" in codes
    assert "AE" in codes
    assert "SG" in codes
    assert "IN" in codes


def test_never_infer_from_company_name_alone():
    # Company HQ must not become job location when location blank
    g = enrich_geography(location=None, title="Engineer at Stripe", description="Build payments.")
    assert g.country_code is None
    assert g.location_provenance in {"unknown", "remote_no_physical_location"} or "unknown" in g.location_provenance


def test_hybrid_and_onsite():
    assert enrich_geography(location="London, UK", description="Hybrid role").workplace_type == "hybrid"
    assert enrich_geography(location="Tokyo, Japan", description="On-site only").workplace_type == "onsite"


def test_iso2_token():
    g = enrich_geography(location="PK")
    assert g.country_code == "PK"


def test_us_state_not_canada_or_india():
    g = enrich_geography(location="San Francisco, CA")
    assert g.country_code == "US"
    assert "us_state:CA" in g.location_provenance
    g2 = enrich_geography(location="Indianapolis, IN")
    assert g2.country_code == "US"
    g3 = enrich_geography(location="Toronto, ON, Canada")
    assert g3.country_code == "CA"


def test_unknown_garbage_stays_unknown():
    g = enrich_geography(location="Somewhere cool")
    assert g.country_code is None
    assert g.location_confidence <= 35

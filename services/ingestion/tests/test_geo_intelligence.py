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


def test_hard_country_limits_from_description():
    from hireasian_ingestion.geo import extract_remote_eligibility as e

    # Real postings from the 2026-12-09 trial.
    focus = "Remote Team: Delivery · Location: Remote (U.S.) · Clearance: U.S. citizenship required."
    assert e(focus) == ("country_list", ["US"])
    cosuno = "Remote. Work fully remotely from anywhere in Europe, or from our office in Berlin."
    scope, codes = e(cosuno)
    assert scope == "country_list" and "DE" in codes and "PK" not in codes
    assert e("Work from anywhere in Europe")[0] == "country_list"  # not "worldwide"
    assert e("Remote. You must be authorized to work in Canada.") == ("country_list", ["CA"])
    assert e("Remote (US only)") == ("country_list", ["US"])
    assert e("Choose to work fully remote (within Germany) or from Berlin.") == ("country_list", ["DE"])
    reedsy = e("We welcome applicants based anywhere in Europe, the USA, and Canada for this role. About Reedsy")
    assert {"DE", "GB", "US", "CA"} <= set(reedsy[1]) and "PK" not in reedsy[1]
    # No limit stated: never invent one.
    assert e("Remote. Serving customers worldwide.") == ("unspecified", None)
    assert e("Remote. Must be authorized to work in the country where you live.") == ("unspecified", None)
    assert e("Remote worldwide") == ("worldwide", None)


def test_skills_are_whole_words_not_substrings():
    from hireasian_ingestion.enrichment import extract_skills as x

    # Everyday words that used to become "go", "ml", "rust" and "java".
    assert x("Product Manager", "Own go-to-market. We go live soon. Good HTML. Trust us. JavaScript") == ["javascript"]
    assert x("Backend", "Go, Rust and ML. Node.js") == ["node", "go", "rust", "machine learning"]


def test_strip_html_decodes_escaped_greenhouse_content():
    from hireasian_ingestion.normalize import strip_html

    raw = "&lt;div class=&quot;content-intro&quot;&gt;&lt;p&gt;&amp;nbsp;&lt;/p&gt;&lt;p&gt;Vynyl&#39;s team &amp;amp; you&lt;/p&gt;"
    assert strip_html(raw) == "Vynyl's team & you"
    assert strip_html("<p>Plain &amp; simple</p>") == "Plain & simple"

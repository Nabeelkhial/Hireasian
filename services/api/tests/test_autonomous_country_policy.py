from types import SimpleNamespace

from app.modules.autonomous_apply.policy import _country_reason


def _cand(country=None, **profile):
    return SimpleNamespace(country=country, profile=profile)


def test_country_limited_jobs_need_the_candidates_country():
    us_only = SimpleNamespace(eligible_countries=["US"])
    assert _country_reason(_cand("Pakistan", country_code="PK"), us_only) == "country_not_eligible"
    assert _country_reason(_cand("Pakistan"), us_only) == "work_country_unverified"  # free text is never guessed
    assert _country_reason(_cand("US"), us_only) is None
    assert _country_reason(_cand("Pakistan"), SimpleNamespace(eligible_countries=None)) is None

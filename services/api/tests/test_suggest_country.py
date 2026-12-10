from types import SimpleNamespace as N

from app.api.v1.auth import _suggest_country


def test_suggested_country_from_resume_location_or_signup_country():
    assert _suggest_country(N(profile={"location": "Islamabad, Pakistan"}, country="")) == "PK"
    assert _suggest_country(N(profile={}, country="Singapore")) == "SG"
    assert _suggest_country(N(profile={"location": "San Francisco, CA"}, country="")) == "US"
    assert _suggest_country(N(profile={}, country="Mars")) is None

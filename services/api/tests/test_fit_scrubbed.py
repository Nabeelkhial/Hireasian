import uuid

from app.models.job import Job
from app.modules.matching.score import assert_no_protected_attrs, score_for_candidate
from app.modules.profile.facts import PROTECTED_KEYS, scrubbed_profile_view


def test_scrubbed_profile_strips_protected():
    view = scrubbed_profile_view(
        {
            "skills": ["Python"],
            "first": "Aisha",
            "last": "Khan",
            "nationality": "SG",
            "gender": "F",
            "roles": ["PM"],
        },
        facts=[
            {
                "kind": "skill",
                "value": "SQL",
                "source": "resume",
                "confirmed": True,
                "evidence": "line 12",
            },
            {
                "kind": "skill",
                "value": "GuessedSkill",
                "source": "ai_guessed",
                "confirmed": False,
                "evidence": "",
            },
        ],
    )
    assert "first" not in view
    assert "nationality" not in view
    assert "gender" not in view
    assert "Python" in view["skills"]
    assert "SQL" in view["skills"]
    assert "GuessedSkill" not in view["skills"]
    assert_no_protected_attrs(view)
    assert not (PROTECTED_KEYS & set(view.keys()))


def test_fit_score_uses_scrubbed_view():
    job = Job(
        id=uuid.uuid4(),
        source="greenhouse",
        external_id="fit-1",
        title="Senior Product Manager Payments",
        company_name="Acme",
        location="Singapore",
        apply_url="https://example.com",
        description_text="Python SQL roadmaps fintech payments",
        is_active=True,
        content_hash="a" * 64,
        raw={},
    )
    result = score_for_candidate(
        job,
        profile={
            "skills": ["Python", "SQL", "Payments"],
            "roles": ["Product Manager"],
            "locations": ["Singapore"],
            "workModes": ["Hybrid"],
            "careerStage": "Senior (7+ years)",
            "industries": ["Fintech"],
            "name": "ShouldNotAffect",
        },
        facts=[],
    )
    assert result.fit_score > 40
    assert len(result.factors) == 5

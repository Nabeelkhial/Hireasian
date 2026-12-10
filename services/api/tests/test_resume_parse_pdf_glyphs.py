from app.services.resume_parse import parse_resume_text

TEXT = """Jane Doe
SKILLS
\x7f Analytics: Amplitude, Mixpanel, SQL
\x7f Shipping: bug triage, support escalations. Tools: ClickUp, Figma
EXPERIENCE
Acme  |  Product Manager  |  Jan 2022 to Present
\x7f Closed a 40% adoption gap in 60 days.
EDUCATION AND AWARDS
BS, Air University Islamabad  |  Project Management Professional (PMP), 2026
Youth Excellence Award (2026)  |  DevCon Hackathon, 1st place (2024)
"""


def test_pdf_bullet_glyphs_bulleted_skills_and_education_with_awards():
    facts = parse_resume_text(TEXT)
    by = lambda k: [f.value for f in facts if f.kind == k]  # noqa: E731
    assert {"Amplitude", "SQL", "support escalations", "ClickUp", "Figma"} <= set(by("skill"))
    assert "Closed a 40% adoption gap in 60 days." in by("experience")
    assert by("degree") == ["BS, Air University Islamabad"]
    assert by("certification") == ["Project Management Professional (PMP), 2026"]

"""Regression: dense TPM PDF-style layout (ALL-CAPS sections, glyph-less bullets)."""

from __future__ import annotations

from pathlib import Path

from app.modules.resume_intelligence_v2.chronology import analyze_chronology
from app.modules.resume_intelligence_v2.quality import score_resume_quality
from app.services.resume_parse import parse_resume_text

FIXTURE = (
    Path(__file__).resolve().parent / "fixtures" / "resume_parse" / "nabeel_tpm_layout.txt"
)


def test_tpm_pdf_layout_extracts_bullets_degree_cert_and_specificity():
    text = FIXTURE.read_text(encoding="utf-8")
    facts = parse_resume_text(text)

    experience = [f for f in facts if f.kind == "experience"]
    roles = [f for f in facts if f.kind == "role" and f.confirmed]
    degrees = [f for f in facts if f.kind == "degree"]
    certs = [f for f in facts if f.kind == "certification"]
    summaries = [f for f in facts if f.kind == "summary"]

    assert len(experience) > 0, "glyph-less experience bullets must be extracted"
    assert len(experience) >= 8
    blob = " ".join(f.value for f in experience).lower()
    assert "georgian government" in blob
    assert "500+ creators" in blob or "500+" in blob
    assert "python, sql, and rest" in blob

    assert any("Senior Product Manager" in r.value for r in roles)
    assert any("REDLC" in r.value or "Protocol" in r.value for r in roles), roles
    assert any("Jun 2022" in r.value and "Dec 2025" in r.value for r in roles)

    assert degrees and "Air University" in degrees[0].value
    assert certs and "PMP" in certs[0].value
    assert "Award" not in certs[0].value
    assert summaries and "Technical Product Manager" in summaries[0].value

    as_dicts = [
        {
            "kind": f.kind,
            "value": f.value,
            "source": f.source,
            "confirmed": f.confirmed,
            "evidence": f.evidence,
        }
        for f in facts
    ]
    chrono = analyze_chronology(as_dicts)
    # Confirmed roles only — no summary/cert year noise
    assert all(
        "PMP" not in (iv.get("raw") or "") and "targeting" not in (iv.get("raw") or "").lower()
        for iv in chrono["intervals"]
    )
    assert chrono["overlapping_employment_pairs"] >= 0

    evidence = {
        "skills": [
            {"name": f.value, "bucket": "claimed"}
            for f in facts
            if f.kind == "skill"
        ][:10]
    }
    quality = score_resume_quality(
        facts=as_dicts,
        evidence_result=evidence,
        chronology=chrono,
        resume_text=text,
    )
    ach = next(d for d in quality["dimensions"] if d["key"] == "achievement_specificity")
    assert ach["score"] and ach["score"] > 0
    chrono_dim = next(d for d in quality["dimensions"] if d["key"] == "date_chronology_consistency")
    assert chrono_dim["score"] is not None and chrono_dim["score"] >= 3

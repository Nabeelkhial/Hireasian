"""Binary DOCX + multi-page PDF resume parse regression (not text-simulated)."""

from __future__ import annotations

from pathlib import Path

from pypdf import PdfReader

from app.services.resume_parse import extract_text_from_bytes, parse_resume_file, parse_resume_text

BIN = (
    Path(__file__).resolve().parent
    / "fixtures"
    / "resume_parse"
    / "generalization"
    / "binaries"
)
DOCX = BIN / "12_docx_priya_ops.docx"
PDF = BIN / "13_multipage_kenji_eng.pdf"


def test_docx_binary_fixture_exists_and_parses_roles_bullets_edu_cert():
    assert DOCX.is_file(), "missing real DOCX fixture"
    text, facts = parse_resume_file(DOCX)
    assert "Priya Nair" in text
    roles = [f for f in facts if f.kind == "role" and f.confirmed]
    bullets = [f for f in facts if f.kind == "experience"]
    degrees = [f for f in facts if f.kind == "degree"]
    certs = [f for f in facts if f.kind == "certification"]
    role_blob = " | ".join(f.value for f in roles)
    assert "Product Operations Manager" in role_blob
    assert "Operations Analyst" in role_blob
    assert len(bullets) >= 2
    assert any("Contoso" in b.value or "playbooks" in b.value.lower() for b in bullets)
    assert degrees and "National University of Singapore" in degrees[0].value
    assert certs and "PMP" in certs[0].value


def test_multipage_pdf_has_two_pages_and_parses_across_pages():
    assert PDF.is_file(), "missing multi-page PDF fixture"
    raw = PDF.read_bytes()
    reader = PdfReader(PDF)
    assert len(reader.pages) == 2

    extracted = extract_text_from_bytes(PDF.name, raw)
    assert "Kenji Watanabe" in extracted
    assert "University of Tokyo" in extracted  # page 2
    assert "AWS Solutions Architect" in extracted

    text, facts = parse_resume_file(PDF)
    assert text.strip()
    roles = [f for f in facts if f.kind == "role" and f.confirmed]
    bullets = [f for f in facts if f.kind == "experience"]
    degrees = [f for f in facts if f.kind == "degree"]
    certs = [f for f in facts if f.kind == "certification"]
    role_blob = " | ".join(f.value for f in roles)
    assert "Senior Engineering Manager" in role_blob
    assert "Staff Software Engineer" in role_blob
    assert len(bullets) >= 3
    assert degrees and "University of Tokyo" in degrees[0].value
    assert certs and "AWS" in certs[0].value

    # Same facts when parsing extracted text directly
    again = parse_resume_text(extracted)
    assert {f.value for f in again if f.kind == "role"} == {
        f.value for f in facts if f.kind == "role"
    }

#!/usr/bin/env python3
"""Regenerate DOCX + multi-page PDF parser fixtures under services/api/tests/fixtures/.../binaries/."""

from __future__ import annotations

import io
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
API = ROOT / "services" / "api"
sys.path.insert(0, str(API))

OUT = API / "tests" / "fixtures" / "resume_parse" / "generalization" / "binaries"


def write_docx() -> Path:
    from docx import Document

    OUT.mkdir(parents=True, exist_ok=True)
    doc = Document()
    for line in [
        "Priya Nair",
        "Product Operations Manager",
        "priya.nair@example.com",
        "",
        "EXPERIENCE",
        "Product Operations Manager — Contoso Labs Singapore Jan 2021 - Present",
        "Scaled onboarding playbooks across APAC markets with measurable ramp time cuts.",
        "Partnered with engineering on SQL dashboards for funnel health reviews.",
        "Operations Analyst — Contoso Labs Singapore Jun 2018 - Dec 2020",
        "Built weekly KPI packs for leadership using Notion and Sheets.",
        "",
        "EDUCATION",
        "B.S. Business Analytics — National University of Singapore 2018",
        "",
        "CERTIFICATIONS",
        "PMP Certification PMI 2021",
        "",
        "SKILLS",
        "SQL Notion Jira Stakeholder management",
    ]:
        doc.add_paragraph(line)
    path = OUT / "12_docx_priya_ops.docx"
    doc.save(path)
    return path


def write_pdf() -> Path:
    def pdf_escape(s: str) -> str:
        return s.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")

    def page_stream(lines: list[str], start_y: int = 720) -> bytes:
        parts = [f"BT /F1 11 Tf 50 {start_y} Td"]
        first = True
        for line in lines:
            if not first:
                parts.append("0 -16 Td")
            first = False
            parts.append(f"({pdf_escape(line)}) Tj")
        parts.append("ET")
        return "\n".join(parts).encode("latin-1", errors="replace")

    page1 = page_stream(
        [
            "Kenji Watanabe",
            "Senior Engineering Manager",
            "kenji.watanabe@example.com",
            "",
            "PROFESSIONAL EXPERIENCE",
            "Senior Engineering Manager - Redwood Systems Tokyo Jan 2020 - Present",
            "Led platform squads delivering APIs used by 40+ internal teams.",
            "Hired and coached 8 engineers across backend and reliability tracks.",
            "Staff Software Engineer - Redwood Systems Tokyo Mar 2016 - Dec 2019",
            "Designed Python services with SQL stores and Redis caching layers.",
            "Reduced p95 latency 35 percent on checkout-critical endpoints.",
        ]
    )
    page2 = page_stream(
        [
            "EDUCATION",
            "M.S. Computer Science - University of Tokyo 2016",
            "",
            "CERTIFICATIONS",
            "AWS Solutions Architect Associate 2019",
            "",
            "SKILLS",
            "Python SQL Redis FastAPI Leadership",
            "",
            "Page 2 of 2 - multi-page regression fixture",
        ]
    )

    objects: list[bytes] = []

    def add(obj: bytes) -> int:
        objects.append(obj)
        return len(objects)

    def add_stream(data: bytes) -> int:
        return add(f"<< /Length {len(data)} >>\nstream\n".encode() + data + b"\nendstream")

    add(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
    add_stream(page1)
    add_stream(page2)
    add(
        b"<< /Type /Page /Parent 6 0 R /MediaBox [0 0 612 792] /Contents 2 0 R "
        b"/Resources << /Font << /F1 1 0 R >> >> >>"
    )
    add(
        b"<< /Type /Page /Parent 6 0 R /MediaBox [0 0 612 792] /Contents 3 0 R "
        b"/Resources << /Font << /F1 1 0 R >> >> >>"
    )
    add(b"<< /Type /Pages /Kids [4 0 R 5 0 R] /Count 2 >>")
    add(b"<< /Type /Catalog /Pages 6 0 R >>")

    buf = io.BytesIO()
    buf.write(b"%PDF-1.4\n")
    offsets = [0]
    for i, obj in enumerate(objects, start=1):
        offsets.append(buf.tell())
        buf.write(f"{i} 0 obj\n".encode())
        buf.write(obj)
        buf.write(b"\nendobj\n")
    xref_pos = buf.tell()
    buf.write(f"xref\n0 {len(objects) + 1}\n".encode())
    buf.write(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        buf.write(f"{off:010d} 00000 n \n".encode())
    buf.write(
        f"trailer\n<< /Size {len(objects) + 1} /Root 7 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode()
    )
    path = OUT / "13_multipage_kenji_eng.pdf"
    path.write_bytes(buf.getvalue())
    return path


def main() -> None:
    docx = write_docx()
    pdf = write_pdf()
    print(f"wrote {docx}")
    print(f"wrote {pdf}")


if __name__ == "__main__":
    main()

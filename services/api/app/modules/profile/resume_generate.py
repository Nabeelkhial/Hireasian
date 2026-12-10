from __future__ import annotations

import html
import re
from typing import Any

from app.modules.profile.facts import confirmed_facts


def _name(candidate: Any) -> str:
    first = str(getattr(candidate, "first", "") or "").strip()
    last = str(getattr(candidate, "last", "") or "").strip()
    return " ".join(p for p in [first, last] if p) or "Candidate"


def render_markdown(candidate: Any, document: dict[str, Any] | None = None) -> str:
    """Deterministic master resume — only confirmed / document fields, no invented claims."""
    document = document or getattr(candidate, "resume_document", None) or {}
    lines: list[str] = []
    name = _name(candidate)
    lines.append(f"# {name}")
    meta = []
    if getattr(candidate, "email", None):
        meta.append(str(candidate.email))
    if getattr(candidate, "country", None):
        meta.append(str(candidate.country))
    if getattr(candidate, "phone", None) and str(candidate.phone).strip():
        meta.append(str(candidate.phone).strip())
    if meta:
        lines.append(" · ".join(meta))
    lines.append("")

    summary = str(document.get("summary") or "").strip()
    if not summary:
        for f in confirmed_facts(getattr(candidate, "resume_facts", None) or []):
            if f.get("kind") == "summary":
                summary = f["value"]
                break
    if summary:
        lines.extend(["## Summary", summary, ""])

    experience = list(document.get("experience") or [])
    if experience:
        lines.append("## Experience")
        for exp in experience:
            if not isinstance(exp, dict):
                continue
            title = str(exp.get("title") or "").strip()
            company = str(exp.get("company") or "").strip()
            dates = str(exp.get("dates") or "").strip()
            head = " — ".join(p for p in [title, company] if p)
            if dates:
                head = f"{head} ({dates})" if head else dates
            if head:
                lines.append(f"### {head}")
            for b in exp.get("bullets") or []:
                text = str(b).strip()
                if text:
                    lines.append(f"- {text}")
            lines.append("")
    else:
        roles = [
            f
            for f in confirmed_facts(getattr(candidate, "resume_facts", None) or [])
            if f.get("kind") in {"role", "experience", "employer"}
        ]
        if roles:
            lines.append("## Experience")
            for f in roles:
                lines.append(f"- {f['value']}")
            lines.append("")

    education = list(document.get("education") or [])
    if education:
        lines.append("## Education")
        for edu in education:
            if not isinstance(edu, dict):
                continue
            degree = str(edu.get("degree") or "").strip()
            school = str(edu.get("school") or "").strip()
            year = str(edu.get("year") or "").strip()
            head = " · ".join(p for p in [degree, school, year] if p)
            if head:
                lines.append(f"- {head}")
        lines.append("")
    else:
        degrees = [
            f
            for f in confirmed_facts(getattr(candidate, "resume_facts", None) or [])
            if f.get("kind") in {"degree", "education"}
        ]
        if degrees:
            lines.append("## Education")
            for f in degrees:
                lines.append(f"- {f['value']}")
            lines.append("")

    skills = [str(s).strip() for s in (document.get("skills") or []) if str(s).strip()]
    if not skills:
        skills = [
            f["value"]
            for f in confirmed_facts(getattr(candidate, "resume_facts", None) or [])
            if f.get("kind") in {"skill", "skills"}
        ]
    if skills:
        lines.append("## Skills")
        lines.append(", ".join(skills))
        lines.append("")

    projects = list(document.get("projects") or [])
    if projects:
        lines.append("## Projects")
        for proj in projects:
            if not isinstance(proj, dict):
                continue
            name_p = str(proj.get("name") or "").strip()
            detail = str(proj.get("detail") or "").strip()
            url = str(proj.get("url") or "").strip()
            if name_p:
                lines.append(f"### {name_p}")
            if detail:
                lines.append(detail)
            if url:
                lines.append(url)
            lines.append("")

    return "\n".join(lines).strip() + "\n"


def render_html(candidate: Any, document: dict[str, Any] | None = None) -> str:
    md = render_markdown(candidate, document)
    # Minimal HTML — no markdown lib dependency; preserve line structure.
    body_parts: list[str] = []
    for line in md.splitlines():
        if line.startswith("# "):
            body_parts.append(f"<h1>{html.escape(line[2:])}</h1>")
        elif line.startswith("## "):
            body_parts.append(f"<h2>{html.escape(line[3:])}</h2>")
        elif line.startswith("### "):
            body_parts.append(f"<h3>{html.escape(line[4:])}</h3>")
        elif line.startswith("- "):
            body_parts.append(f"<li>{html.escape(line[2:])}</li>")
        elif line.strip() == "":
            body_parts.append("")
        else:
            body_parts.append(f"<p>{html.escape(line)}</p>")
    # Wrap consecutive li
    joined: list[str] = []
    in_ul = False
    for part in body_parts:
        if part.startswith("<li>"):
            if not in_ul:
                joined.append("<ul>")
                in_ul = True
            joined.append(part)
        else:
            if in_ul:
                joined.append("</ul>")
                in_ul = False
            joined.append(part)
    if in_ul:
        joined.append("</ul>")

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<title>{html.escape(_name(candidate))} — OpenJobClaw resume</title>
<style>
  body {{ margin: 0; padding: 32px 24px; font-family: Inter, system-ui, sans-serif;
         background: #F6F4EF; color: #14171A; line-height: 1.5; }}
  main {{ max-width: 720px; margin: 0 auto; background: #fff; padding: 32px;
          border-radius: 16px; border: 1px solid #DCD7CC; }}
  h1 {{ font-family: 'Space Grotesk', sans-serif; font-size: 28px; margin: 0 0 8px; }}
  h2 {{ font-family: 'Space Grotesk', sans-serif; font-size: 18px; margin: 24px 0 8px;
        color: #0F7A5C; text-transform: uppercase; letter-spacing: 0.06em; font-size: 13px; }}
  h3 {{ font-size: 16px; margin: 12px 0 4px; }}
  p, li {{ font-size: 15px; color: #14171A; }}
  ul {{ padding-left: 20px; margin: 0 0 8px; }}
  .meta {{ color: #5B6168; font-size: 13px; margin-bottom: 16px; }}
</style>
</head>
<body><main>{"".join(joined)}</main></body>
</html>
"""


def _pdf_escape(text: str) -> str:
    # PDF literal strings: escape \, (, )
    cleaned = re.sub(r"[^\x20-\x7E\n]", "?", text)
    return cleaned.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def render_pdf_bytes(candidate: Any, document: dict[str, Any] | None = None) -> bytes:
    """Minimal single-page-ish text PDF (Helvetica). No AGPL deps — employers can download PDF."""
    md = render_markdown(candidate, document)
    lines = md.splitlines() or ["(empty resume)"]
    # Word-wrap to ~90 chars
    wrapped: list[str] = []
    for raw in lines:
        line = raw.replace("\t", " ")
        if len(line) <= 90:
            wrapped.append(line)
            continue
        while len(line) > 90:
            cut = line.rfind(" ", 0, 90)
            if cut < 40:
                cut = 90
            wrapped.append(line[:cut])
            line = line[cut:].lstrip()
        if line:
            wrapped.append(line)

    page_height = 792
    margin_top = 54
    margin_left = 54
    line_height = 14
    max_lines = int((page_height - margin_top - 54) / line_height)
    pages: list[list[str]] = []
    for i in range(0, len(wrapped), max_lines):
        pages.append(wrapped[i : i + max_lines])
    if not pages:
        pages = [[""]]

    objects: list[bytes] = []
    # 1 Catalog, 2 Pages, then per page: Page + Contents, then Font
    font_obj_num = 3 + len(pages) * 2

    page_obj_nums: list[int] = []
    content_obj_nums: list[int] = []
    for i in range(len(pages)):
        page_obj_nums.append(3 + i * 2)
        content_obj_nums.append(4 + i * 2)

    kids = " ".join(f"{n} 0 R" for n in page_obj_nums)
    objects.append(b"<< /Type /Catalog /Pages 2 0 R >>")
    objects.append(f"<< /Type /Pages /Kids [{kids}] /Count {len(pages)} >>".encode())

    for page_lines, page_n, content_n in zip(pages, page_obj_nums, content_obj_nums):
        y = page_height - margin_top
        content_cmds = ["BT", "/F1 11 Tf", f"{margin_left} {y} Td", "14 TL"]
        for idx, line in enumerate(page_lines):
            if idx == 0:
                content_cmds.append(f"({_pdf_escape(line)}) Tj")
            else:
                content_cmds.append("T*")
                content_cmds.append(f"({_pdf_escape(line)}) Tj")
        content_cmds.append("ET")
        stream = "\n".join(content_cmds).encode("latin-1", errors="replace")
        # Page object
        objects.append(
            (
                f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 {page_height}] "
                f"/Contents {content_n} 0 R /Resources << /Font << /F1 {font_obj_num} 0 R >> >> >>"
            ).encode()
        )
        objects.append(f"<< /Length {len(stream)} >>\nstream\n".encode() + stream + b"\nendstream")

    objects.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")

    # Assemble with xref
    out = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for i, obj in enumerate(objects, start=1):
        offsets.append(len(out))
        out.extend(f"{i} 0 obj\n".encode())
        out.extend(obj)
        out.extend(b"\nendobj\n")
    xref_pos = len(out)
    out.extend(f"xref\n0 {len(objects) + 1}\n".encode())
    out.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        out.extend(f"{off:010d} 00000 n \n".encode())
    out.extend(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode()
    )
    return bytes(out)

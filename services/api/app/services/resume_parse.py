from __future__ import annotations

import io
import re
from dataclasses import dataclass
from pathlib import Path

# PDF: pypdf (BSD). Docling (MIT) is the longer-term layout-aware option.
# PyMuPDF was removed — AGPL/commercial; see docs note in pyproject.


@dataclass
class ResumeFact:
    kind: str
    value: str
    source: str  # resume | ai_guessed | user_entered
    confirmed: bool
    evidence: str

    @property
    def section(self) -> str:
        return self.kind.title()

    @property
    def text(self) -> str:
        return self.value


EMAIL_RE = re.compile(r"[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}", re.I)
PHONE_RE = re.compile(r"\+?[\d][\d\s\-()]{7,}\d")

_MONTH = (
    r"(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|"
    r"aug(?:ust)?|sep(?:tember)?|sept|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)"
)
# 2021 – Present | 2019-2021 | Jan 2024 – Jun 2024 | January 2024 - Present
DATE_RANGE_RE = re.compile(
    rf"(?:{_MONTH}\.?\s+)?20\d{{2}}\s*[–\-—]\s*"
    rf"(?:(?:{_MONTH}\.?\s+)?20\d{{2}}|present|now|current)",
    re.I,
)
YEAR_ONLY_RE = re.compile(r"^20\d{2}$")
HEADING_RE = re.compile(r"^(#{1,6})\s+(.*)$")
BULLET_RE = re.compile(r"^[-*•]\s+(.*)$")
SECTION_ALIASES = {
    "experience": "experience",
    "work experience": "experience",
    "employment": "experience",
    "work history": "experience",
    "professional experience": "experience",
    "education": "education",
    "skills": "skills",
    "summary": "summary",
    "profile": "summary",
    "about": "summary",
    "projects": "projects",
    "languages": "languages",
    "notes": "notes",
    "notes for hireasian qa": "notes",
}

SKILL_HINTS = [
    "python",
    "sql",
    "figma",
    "payments",
    "roadmaps",
    "apis",
    "fastapi",
    "react",
    "a/b testing",
    "stakeholder",
    "notion",
]


def layout_limitations_from_text(text: str) -> list[str]:
    """Deterministic layout/parser limitation signals — never invent missing content."""
    lim: list[str] = []
    if not (text or "").strip():
        lim.append("empty_or_unreadable_text")
        return lim
    if text.count("|") >= 8 or "\t\t" in text:
        lim.append("multi_column_or_table_markers_detected")
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    if len(lines) >= 12:
        head = lines[:4]
        tail = lines[-4:]
        if head == tail:
            lim.append("repeated_header_footer_block_detected")
    # Very short extraction relative to page count heuristics is unavailable here;
    # callers should treat sparse facts as incomplete parse, not as empty resume proof.
    if len(lines) <= 3 and len(text) < 120:
        lim.append("sparse_extracted_text")
    return lim


def extract_text_from_bytes(filename: str, data: bytes) -> str:
    name = filename.lower()
    if name.endswith(".md") or name.endswith(".txt"):
        return data.decode("utf-8", errors="ignore")
    if name.endswith(".pdf"):
        try:
            from pypdf import PdfReader

            reader = PdfReader(io.BytesIO(data))
            if len(reader.pages) > 20:
                raise ValueError("PDF exceeds 20 pages")
            parts = []
            for page in reader.pages:
                parts.append(page.extract_text() or "")
            return "\n".join(parts)
        except ValueError:
            raise
        except Exception:
            return data.decode("utf-8", errors="ignore")
    if name.endswith(".docx"):
        try:
            from docx import Document

            document = Document(io.BytesIO(data))
            return "\n".join(p.text for p in document.paragraphs)
        except Exception:
            return data.decode("utf-8", errors="ignore")
    return data.decode("utf-8", errors="ignore")


def _strip_heading(line: str) -> tuple[int, str]:
    m = HEADING_RE.match(line.strip())
    if not m:
        return 0, line.strip()
    return len(m.group(1)), m.group(2).strip()


def _section_key(title: str) -> str | None:
    return SECTION_ALIASES.get(title.strip().lower())


def _is_date_line(line: str) -> bool:
    s = line.strip()
    if YEAR_ONLY_RE.match(s):
        return True
    return bool(DATE_RANGE_RE.search(s)) and len(s) <= 48


def _looks_like_role_title(line: str) -> bool:
    """Title lines often use em dash / hyphen between role and company."""
    s = line.strip()
    if not s or _is_date_line(s):
        return False
    low = s.lower()
    if low.startswith(("http://", "https://", "skills:")):
        return False
    if "—" in s or " – " in s or " - " in s:
        return True
    # Common job-ish tokens without requiring a date on the same line
    return bool(
        re.search(
            r"\b(intern|engineer|manager|designer|analyst|ambassador|lead|director|"
            r"developer|consultant|specialist|coordinator|associate|officer)\b",
            low,
        )
    )


def parse_resume_text(text: str) -> list[ResumeFact]:
    facts: list[ResumeFact] = []
    raw_lines = text.splitlines()

    emails = EMAIL_RE.findall(text)
    if emails:
        facts.append(ResumeFact("contact", emails[0], "resume", True, "regex:email"))
    phones = PHONE_RE.findall(text)
    if phones:
        facts.append(ResumeFact("contact", phones[0].strip(), "resume", True, "regex:phone"))

    section: str | None = None
    pending_role: str | None = None
    role_count = 0

    def flush_role(title: str, dates: str = "") -> None:
        nonlocal role_count
        value = " · ".join(p for p in [title.strip(), dates.strip()] if p)
        if not value:
            return
        facts.append(
            ResumeFact(
                "role",
                value,
                "resume",
                True,
                f"experience:{title[:80]}",
            )
        )
        role_count += 1

    for raw in raw_lines:
        if not raw.strip():
            continue

        level, content = _strip_heading(raw)
        bullet_m = BULLET_RE.match(content) if level == 0 else None
        line = bullet_m.group(1).strip() if bullet_m else content

        if level == 1 and not section:
            # H1 is usually the candidate name — skip as role
            continue

        if level in (1, 2):
            key = _section_key(line)
            if key:
                if pending_role:
                    flush_role(pending_role)
                    pending_role = None
                section = key
                continue

        if level >= 3:
            # ### Role — Company under Experience (or anywhere job-like)
            if section in (None, "experience") or _looks_like_role_title(line):
                if pending_role:
                    flush_role(pending_role)
                pending_role = line
                section = section or "experience"
                continue

        if section == "notes":
            continue

        if section == "education" or (
            section != "experience"
            and any(
                k in line.lower()
                for k in (
                    "university",
                    "bsc",
                    "b.s",
                    "b.e",
                    "mba",
                    "bachelor",
                    "bits ",
                    "national university",
                    "diliman",
                )
            )
        ):
            if level == 0 and not bullet_m:
                facts.append(ResumeFact("degree", line, "resume", True, line[:120]))
            continue

        if section == "skills":
            # Split common delimiters; keep skill hints for the whole blob later
            continue

        if section == "summary":
            if level == 0 and not bullet_m and len(line) > 40:
                facts.append(ResumeFact("summary", line[:400], "resume", True, "section:summary"))
            continue

        if section == "experience" or pending_role is not None:
            if _is_date_line(line):
                if pending_role:
                    flush_role(pending_role, line)
                    pending_role = None
                else:
                    # Date-only line (legacy heuristic) still counts as a role anchor
                    facts.append(ResumeFact("role", line, "resume", True, f"date:{line[:40]}"))
                    role_count += 1
                continue

            if bullet_m:
                if pending_role:
                    flush_role(pending_role)
                    pending_role = None
                # Inline "Skills: a, b" on a bullet — skip as experience body
                if line.lower().startswith("skills:"):
                    continue
                facts.append(
                    ResumeFact(
                        "experience",
                        line[:300],
                        "resume",
                        True,
                        "bullet",
                    )
                )
                continue

            if _looks_like_role_title(line) or DATE_RANGE_RE.search(line):
                # Same-line "Senior PM, Payments - 2020 - Present"
                if pending_role:
                    flush_role(pending_role)
                    pending_role = None
                date_m = DATE_RANGE_RE.search(line)
                if date_m and date_m.start() > 8:
                    title = line[: date_m.start()].strip(" -–—·|,")
                    dates = date_m.group(0)
                    flush_role(title or line, dates)
                elif _looks_like_role_title(line):
                    pending_role = line
                else:
                    facts.append(ResumeFact("role", line, "resume", True, line[:120]))
                    role_count += 1
                continue

    if pending_role:
        flush_role(pending_role)

    # Plain-text CVs without ## Experience: catch "Title 2020 – Present" anywhere
    if role_count == 0:
        for raw in raw_lines:
            level, content = _strip_heading(raw)
            if level and level < 3:
                continue
            line = content
            if BULLET_RE.match(line):
                continue
            date_m = DATE_RANGE_RE.search(line)
            if date_m and date_m.start() > 0:
                title = line[: date_m.start()].strip(" -–—·|,")
                flush_role(title or line, date_m.group(0))
            elif _is_date_line(line):
                facts.append(ResumeFact("role", line, "resume", True, f"date:{line[:40]}"))

    # Keyword hints — skip when the only mention is non-hands-on / interest language.
    _NON_CLAIM = (
        "no experience with",
        "familiar with the concept",
        "interested in learning",
        "want to learn",
        "seeking a role in",
        "worked alongside",
        "managed a team that used",
        "exposure to",
        "basic knowledge of",
    )
    blob = text.lower()
    for skill in SKILL_HINTS:
        if skill not in blob:
            continue
        # If every occurrence sits near a non-claim phrase, do not invent a skill fact.
        idx = 0
        claimable = False
        while True:
            pos = blob.find(skill, idx)
            if pos < 0:
                break
            window = blob[max(0, pos - 64) : pos + len(skill) + 16]
            if not any(p in window for p in _NON_CLAIM):
                claimable = True
                break
            idx = pos + len(skill)
        if not claimable:
            continue
        label = skill.title() if skill != "sql" else "SQL"
        if skill == "a/b testing":
            label = "A/B Testing"
        facts.append(ResumeFact("skill", label, "resume", True, f"keyword:{skill}"))

    # Soft targeting guess from summary / early body (never confirmed)
    for raw in raw_lines[:16]:
        _, content = _strip_heading(raw)
        low = content.lower()
        if any(w in low for w in ("product manager", "engineer", "designer", "marketing", "operations")):
            if content.startswith("#"):
                continue
            facts.append(
                ResumeFact(
                    "role",
                    f"Likely targeting: {content[:80]}",
                    "ai_guessed",
                    False,
                    "inferred from header lines",
                )
            )
            break

    seen: set[tuple[str, str]] = set()
    out: list[ResumeFact] = []
    for f in facts:
        key = (f.kind, f.value.lower())
        if key in seen:
            continue
        seen.add(key)
        out.append(f)
    return out


def parse_resume_file(path: Path) -> tuple[str, list[ResumeFact]]:
    data = path.read_bytes()
    text = extract_text_from_bytes(path.name, data)
    return text, parse_resume_text(text)

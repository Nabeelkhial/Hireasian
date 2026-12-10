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
# also 01/2021 - Current | March 2019 to December 2020 | 1998 - 2003
DATE_RANGE_RE = re.compile(
    rf"(?:{_MONTH}\.?\s+|\b\d{{1,2}}/)?(?:19|20)\d{{2}}\s*(?:[–\-—]|\bto\b)\s*"
    rf"(?:(?:{_MONTH}\.?\s+|\d{{1,2}}/)?(?:19|20)\d{{2}}|present|now|current)",
    re.I,
)
YEAR_ONLY_RE = re.compile(r"^20\d{2}$")
HEADING_RE = re.compile(r"^(#{1,6})\s+(.*)$")
# PDF extractors often strip glyphs; keep common bullets + private-use Wingdings-ish.
BULLET_RE = re.compile(
    r"^[ \t]*(?:[-*•▪‣◦●·]|\uf0b7|\u25cf|\u25a0|\x7f|∙)\s+(.*)$"
)
SECTION_ALIASES = {
    "experience": "experience",
    "work experience": "experience",
    "employment": "experience",
    "work history": "experience",
    "professional experience": "experience",
    "employment history": "experience",
    "career history": "experience",
    "relevant experience": "experience",
    "academic background": "education",
    "education & training": "education",
    "qualifications": "education",
    "skills & tools": "skills",
    "skills and tools": "skills",
    "key skills": "skills",
    "technical skills & tools": "skills",
    "education": "education",
    "education & certification": "education",
    "education, certification & recognition": "education",
    "education certification & recognition": "education",
    "credentials": "education",
    "education and awards": "education",
    "education & awards": "education",
    "how i use ai": "notes",
    "certifications": "certifications",
    "certification": "certifications",
    "skills": "skills",
    "core skills": "skills",
    "technical skills": "skills",
    "toolkit": "skills",
    "tools": "skills",
    "summary": "summary",
    "profile": "summary",
    "about": "summary",
    "about me": "summary",
    "projects": "projects",
    "what i've built": "projects",
    "what ive built": "projects",
    "languages": "languages",
    "awards": "awards",
    "recognition": "awards",
    "notes": "notes",
    "notes for hireasian qa": "notes",
}

_PAGE_FOOTER_RE = re.compile(r"\bpage\s+\d+\s+of\s+\d+\b", re.I)
_CERT_TOKEN_RE = re.compile(
    r"\b(pmp|cspo|csm|aws|azure|gcp|scrum|certified|certification|professional\s*\(pmp\))\b",
    re.I,
)
_DEGREE_TOKEN_RE = re.compile(
    r"\b(university|bachelor|b\.?s\.?\b|b\.?e\.?\b|bsc\b|mba\b|master|phd\b|college|diploma|"
    r"[bm]\.\s?sc\b|msc\b|[bm]\.?\s?tech\b|b\.a\b|m\.s\b|m\.a\b|polytechnic|institute of technology)\b",
    re.I,
)
_ACTION_START_RE = re.compile(
    r"^(took|led|lead|ran|owned|built|shipped|designed|delivered|managed|closed|"
    r"kept|guided|partnered|improved|launched|created|implemented|developed|"
    r"coordinated|analyzed|analysed|reduced|increased|drove|defined|wrote|"
    r"established|translated|refined|contributed|prevented|acquired)\b",
    re.I,
)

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
    "mixpanel",
    "agile",
    "scrum",
    "miro",
    "github",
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
    cleaned = title.strip().rstrip(":").strip()
    return SECTION_ALIASES.get(cleaned.lower())


def _plain_section_key(line: str) -> str | None:
    """Detect markdown-less section headers (ALL CAPS / Title Case aliases)."""
    key = _section_key(line)
    if key:
        return key
    s = line.strip().rstrip(":")
    # ALL-CAPS short headers from PDF extractors (EXPERIENCE, SUMMARY, CORE SKILLS)
    if s.isupper() and 3 <= len(s) <= 72:
        return SECTION_ALIASES.get(s.lower())
    return None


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
    if _PAGE_FOOTER_RE.search(s):
        return False
    # Long punctuated sentences are achievements (e.g. "Lead platform APIs….")
    if (s.endswith(".") or len(s) > 90) and _ACTION_START_RE.match(s):
        return False
    # Wrapped achievement ("Lead a 15-person team of engineers, designers ...") vs a short title.
    if _ACTION_START_RE.match(s) and (len(s) > 60 or ", " in s or ". " in s) and "|" not in s:
        return False
    if "—" in s or " – " in s or " - " in s or "|" in s:
        # Degree/cert lines also use em dashes — not employment titles.
        if _DEGREE_TOKEN_RE.search(s) or _CERT_TOKEN_RE.search(s):
            return False
        return True
    # Common job-ish tokens without requiring a date on the same line
    return bool(
        re.search(
            r"\b(intern|engineer|manager|designer|analyst|ambassador|lead|director|head|"
            r"developer|consultant|specialist|coordinator|associate|officer|founder)\b",
            low,
        )
        and not s.endswith(".")
        and len(s) <= 90
    )


def _looks_like_role_continuation(line: str) -> bool:
    """Company/location wrap after a role title (e.g. 'Protocol (Pakistan)')."""
    s = line.strip()
    if not s or len(s) > 72:
        return False
    if _is_date_line(s) or BULLET_RE.match(s) or _plain_section_key(s):
        return False
    if _ACTION_START_RE.match(s) or _PAGE_FOOTER_RE.search(s):
        return False
    if DATE_RANGE_RE.search(s):
        return False
    # Short fragment: often company continuation, not an achievement sentence.
    return len(s.split()) <= 8 and not s.endswith(".")


def _looks_like_prose_bullet(line: str) -> bool:
    """Glyph-less achievement lines common after pypdf extraction."""
    s = line.strip()
    if len(s) < 28:
        return False
    if _is_date_line(s) or _plain_section_key(s) or _PAGE_FOOTER_RE.search(s):
        return False
    if _looks_like_role_title(s) and DATE_RANGE_RE.search(s):
        return False
    if _looks_like_role_title(s) and len(s) < 90 and not s.endswith("."):
        # Bare role title without trailing period — not a bullet.
        return False
    if _ACTION_START_RE.match(s):
        return True
    # Longer prose under a role is usually an achievement or context sentence.
    return len(s) >= 40 and (s[0].isupper() or s[0].isdigit())


def _is_soft_wrap_continuation(line: str, prev: str | None = None) -> bool:
    s = line.strip()
    if not s or _plain_section_key(s) or _is_date_line(s) or BULLET_RE.match(s):
        return False
    if _looks_like_role_title(s) and DATE_RANGE_RE.search(s):
        return False
    if _PAGE_FOOTER_RE.search(s):
        return False
    # Labeled sibling rows under Education / Recognition — never glue onto prior fact.
    if re.match(r"^(awards?|languages?|interests?|links?)\s*:", s, re.I):
        return False
    # New achievement sentence (action verb) is its own bullet, not a wrap.
    if _ACTION_START_RE.match(s) and (not prev or prev.rstrip().endswith((".", "!", "?"))):
        return False
    # Wrapped mid-sentence: lowercase start, or em-dash continuation, or short close.
    if s[0].islower() or s.startswith(("—", "–", "-", "and ", "or ", "to ", "with ", "for ")):
        return True
    if s.startswith("(") and len(s) < 48:
        return True
    # pypdf often wraps after a mid-sentence capital word ("winning the" / "Georgian…").
    if prev and not prev.rstrip().endswith((".", "!", "?", ";", ":", ")")):
        if DATE_RANGE_RE.search(s) and _looks_like_role_title(s):
            return False
        return True
    return False


def _looks_like_new_credential_line(line: str) -> bool:
    """True when a line starts a new degree/cert entry (do not soft-wrap into previous)."""
    s = line.strip()
    if not s:
        return False
    if re.match(
        r"^(m\.?\s*s\.?|b\.?\s*s\.?|b\.?\s*a\.?|b\.?\s*e\.?|bsc|mba|phd|mphil|"
        r"associate|diploma|aws|google|azure|pmp|cspo|csm)\b",
        s,
        re.I,
    ):
        return True
    if _CERT_TOKEN_RE.search(s) and s[0].isupper():
        return True
    if _DEGREE_TOKEN_RE.search(s) and (
        "—" in s or " – " in s or " - " in s or "·" in s or "|" in s
    ):
        return True
    return False


def _emit_education_or_cert(facts: list[ResumeFact], line: str) -> None:
    """Split degree vs certification on | / labeled education lines — never invent."""
    cleaned = re.sub(
        r"^(education\s*&\s*certification|education|certifications?|credentials)\s*:\s*",
        "",
        line.strip(),
        flags=re.I,
    ).strip()
    if not cleaned:
        return
    # Also split bare "MBA — INSEAD 2020 PMP Certification PMI 2022" style mashups
    parts = [p.strip() for p in re.split(r"\s*\|\s*", cleaned) if p.strip()]
    expanded: list[str] = []
    for part in parts:
        # Split glued degree + cert without a pipe
        m = re.search(
            r"^(.*?\b(?:university|college|insead|standford|stanford|bits|nus)\b.*?)(\s+(?:PMP|AWS|Google|Azure|CSPO|CSM)\b.*)$",
            part,
            re.I,
        )
        if m and _DEGREE_TOKEN_RE.search(m.group(1)):
            expanded.append(m.group(1).strip())
            expanded.append(m.group(2).strip())
        else:
            expanded.append(part)
    for part in expanded:
        low = part.lower()
        if low.startswith("awards:") or low.startswith("languages:"):
            continue
        is_cert = bool(_CERT_TOKEN_RE.search(part)) and not bool(_DEGREE_TOKEN_RE.search(part))
        if is_cert:
            facts.append(
                ResumeFact("certification", part[:240], "resume", True, "section:certification")
            )
            continue
        if _DEGREE_TOKEN_RE.search(part) or "education" in low:
            facts.append(ResumeFact("degree", part[:240], "resume", True, "section:education"))
            if _CERT_TOKEN_RE.search(part) and "pmp" in low:
                m = re.search(
                    r"(Project Management Professional.*|PMP\b.*)$",
                    part,
                    re.I,
                )
                if m and m.group(1).strip() != part.strip():
                    facts.append(
                        ResumeFact(
                            "certification",
                            m.group(1).strip()[:240],
                            "resume",
                            True,
                            "section:certification",
                        )
                    )
            continue
        if _CERT_TOKEN_RE.search(part):
            facts.append(
                ResumeFact("certification", part[:240], "resume", True, "section:certification")
            )


def _emit_skill_tokens(facts: list[ResumeFact], line: str) -> None:
    """Pull explicit skill tokens from a skills-section line without inventing."""
    body = re.sub(r"^[^:]{1,40}:\s*", "", line.strip())
    for tok in re.split(r"[,;|]|·|•|\.\s+|\b[A-Z][a-z]+:\s*", body):
        skill = tok.strip(" \t-–—/")
        if not skill or len(skill) < 2 or len(skill) > 48:
            continue
        words = skill.split()
        # Skip sentence fragments / metric phrases / ultra-generic tokens
        if len(words) > 5:
            continue
        # Metrics ("5 years", "$2M", "40%") are not skills; "ERC-3643" and "B2B" are.
        if skill[0].isdigit() or "$" in skill or "%" in skill:
            continue
        if skill.lower() in {
            "discovery",
            "leadership",
            "change control",
            "incident triage",
        }:
            continue
        if _PAGE_FOOTER_RE.search(skill) or EMAIL_RE.search(skill):
            continue
        # Split slash pairs like Agile/Scrum into two skills
        if "/" in skill and " " not in skill:
            for part in skill.split("/"):
                part = part.strip()
                if part:
                    facts.append(
                        ResumeFact("skill", part[:48], "resume", True, "section:skills")
                    )
            continue
        facts.append(ResumeFact("skill", skill[:48], "resume", True, "section:skills"))


def parse_resume_text(text: str) -> list[ResumeFact]:
    facts: list[ResumeFact] = []
    raw_lines = text.splitlines()

    emails = EMAIL_RE.findall(text)
    if emails:
        facts.append(ResumeFact("contact", emails[0], "resume", True, "regex:email"))
    phones = PHONE_RE.findall(text)
    if phones:
        facts.append(ResumeFact("contact", phones[0].strip(), "resume", True, "regex:phone"))

    # PDF exports repeat the name as a page header; drop it after its first line.
    name_line = next((ln.strip() for ln in raw_lines if ln.strip()), "")
    skill_carry = ""  # "ERC-" wrapped onto "3643 security tokens"

    section: str | None = None
    pending_role: str | None = None
    pending_company: str | None = None
    pending_bullet: str | None = None
    role_count = 0
    active_role = False  # True after a role is flushed until next role/section

    def flush_bullet() -> None:
        nonlocal pending_bullet
        if not pending_bullet:
            return
        body = re.sub(r"\s+", " ", pending_bullet).strip()
        pending_bullet = None
        if len(body) < 12 or body.lower().startswith("skills:"):
            return
        facts.append(ResumeFact("experience", body[:400], "resume", True, "bullet"))

    def flush_role(title: str, dates: str = "") -> None:
        nonlocal role_count, active_role, pending_company
        flush_bullet()
        # "Company" on its own line above "Title, dates": keep the employer with the role.
        if pending_company and pending_company.lower() not in title.lower():
            title = f"{title.strip(' |,')}, {pending_company}"
        pending_company = None
        value = " · ".join(p for p in [title.strip(" |"), dates.strip()] if p)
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
        active_role = True

    def begin_section(key: str) -> None:
        nonlocal section, pending_role, active_role
        flush_bullet()
        if pending_role:
            flush_role(pending_role)
            pending_role = None
        section = key
        active_role = False

    for raw in raw_lines:
        if not raw.strip():
            # Blank line ends a soft-wrapped bullet but keeps the role context.
            flush_bullet()
            continue

        level, content = _strip_heading(raw)
        bullet_m = BULLET_RE.match(content) if level == 0 else None
        line = bullet_m.group(1).strip() if bullet_m else content

        if _PAGE_FOOTER_RE.search(line) or (section and name_line and line == name_line):
            continue

        if level == 1 and not section:
            # H1 is usually the candidate name — skip as role
            continue

        if level in (1, 2):
            key = _section_key(line)
            if key:
                begin_section(key)
                continue

        if level == 0:
            key = _plain_section_key(line)
            if key:
                begin_section(key)
                continue

        if level >= 3:
            # ### Role — Company under Experience (or anywhere job-like)
            if section in (None, "experience") or _looks_like_role_title(line):
                if pending_role:
                    flush_role(pending_role)
                pending_role = line
                section = section or "experience"
                continue

        if section == "notes" or section == "awards":
            flush_bullet()
            continue

        if section in ("education", "certifications") or (
            section not in ("experience", "skills", "summary")
            and section is not None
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
            flush_bullet()
            if level == 0:
                if re.match(r"^(awards?|languages?|interests?)\s*:", line, re.I):
                    continue
                # Awards share "Education and awards" sections; they are not credentials.
                if re.search(r"\b(award|hackathon|finalist|runner-up|winner|world cup)\b", line, re.I):
                    continue
                if (
                    facts
                    and facts[-1].kind in ("degree", "certification")
                    and not _looks_like_new_credential_line(line)
                    and _is_soft_wrap_continuation(line, facts[-1].value)
                ):
                    last = facts[-1]
                    facts[-1] = ResumeFact(
                        last.kind,
                        f"{last.value} {line}".strip()[:240],
                        last.source,
                        last.confirmed,
                        last.evidence,
                    )
                    continue
                if section == "certifications" or (
                    _CERT_TOKEN_RE.search(line) and not _DEGREE_TOKEN_RE.search(line)
                ):
                    facts.append(
                        ResumeFact(
                            "certification",
                            line[:240],
                            "resume",
                            True,
                            "section:certification",
                        )
                    )
                else:
                    _emit_education_or_cert(facts, line)
            continue

        # Education-like lines before a section is known (PDF with late header)
        if section is None and level == 0 and (
            line.lower().startswith("education")
            or (_DEGREE_TOKEN_RE.search(line) and _CERT_TOKEN_RE.search(line))
        ):
            flush_bullet()
            _emit_education_or_cert(facts, line)
            continue

        if section == "skills":
            flush_bullet()
            if level == 0 and not bullet_m:
                line, skill_carry = (skill_carry + ("" if skill_carry.endswith("-") else " ") + line).strip(), ""
                if line.endswith("-") or re.search(r"\b(with|and|of|for|to|in)$", line):
                    skill_carry = line
                    continue
                _emit_skill_tokens(facts, line)
            elif bullet_m:  # "• Analytics: Amplitude, SQL" lists skills too
                _emit_skill_tokens(facts, line)
            continue

        if section == "summary":
            flush_bullet()
            if level == 0 and not bullet_m and len(line) > 40:
                if facts and facts[-1].kind == "summary" and _is_soft_wrap_continuation(
                    line, facts[-1].value
                ):
                    prev = facts[-1]
                    facts[-1] = ResumeFact(
                        "summary",
                        f"{prev.value} {line}".strip()[:600],
                        prev.source,
                        prev.confirmed,
                        prev.evidence,
                    )
                else:
                    facts.append(
                        ResumeFact("summary", line[:400], "resume", True, "section:summary")
                    )
            continue

        if section == "experience" or pending_role is not None or active_role:
            if _is_date_line(line):
                flush_bullet()
                if pending_role:
                    flush_role(pending_role, line)
                    pending_role = None
                else:
                    # Date-only line (legacy heuristic) still counts as a role anchor
                    if pending_company:
                        flush_role(line)
                    else:
                        facts.append(ResumeFact("role", line, "resume", True, f"date:{line[:40]}"))
                        role_count += 1
                        active_role = True
                continue

            if pending_role and _looks_like_role_continuation(line):
                pending_role = f"{pending_role} {line}".strip()
                continue

            if bullet_m:
                flush_bullet()
                if pending_role:
                    flush_role(pending_role)
                    pending_role = None
                if line.lower().startswith("skills:"):
                    continue
                pending_bullet = line
                continue

            # Soft-wrap continuation of the current glyph-less bullet
            if pending_bullet and _is_soft_wrap_continuation(line, pending_bullet):
                pending_bullet = f"{pending_bullet} {line}".strip()
                continue

            if pending_bullet and _looks_like_prose_bullet(line):
                flush_bullet()
                pending_bullet = line
                continue

            if _looks_like_role_title(line) or (
                DATE_RANGE_RE.search(line) and not _looks_like_prose_bullet(line)
            ):
                flush_bullet()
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
                    section = section or "experience"
                else:
                    facts.append(ResumeFact("role", line, "resume", True, line[:120]))
                    role_count += 1
                    active_role = True
                continue

            if (
                section == "experience" and not pending_role
                and (not pending_bullet or pending_bullet.rstrip().endswith((".", "!", "?")))
                and len(line.split()) <= 5 and not re.search(r"[.:;!?]$", line)
            ):
                pending_company = line  # ponytail: a short bare line here is the next role's employer
                continue

            # Glyph-less prose under a role → experience bullet (no paraphrasing)
            if (active_role or pending_role or section == "experience") and _looks_like_prose_bullet(
                line
            ):
                if pending_role:
                    flush_role(pending_role)
                    pending_role = None
                if pending_bullet:
                    flush_bullet()
                pending_bullet = line
                continue

    flush_bullet()
    if pending_role:
        flush_role(pending_role)

    # Plain-text CVs without ## Experience: catch "Title 2020 – Present" anywhere
    if role_count == 0:
        for raw in raw_lines:
            level, content = _strip_heading(raw)
            if level and level < 3:
                continue
            line = content
            if BULLET_RE.match(line) or _plain_section_key(line):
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
    existing_skills = {
        f.value.lower() for f in facts if f.kind == "skill"
    }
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
        if skill == "github":
            label = "GitHub"
        if label.lower() in existing_skills:
            continue
        facts.append(ResumeFact("skill", label, "resume", True, f"keyword:{skill}"))
        existing_skills.add(label.lower())

    # Soft targeting guess from summary / early body (never confirmed)
    for raw in raw_lines[:16]:
        _, content = _strip_heading(raw)
        low = content.lower()
        if any(w in low for w in ("product manager", "engineer", "designer", "marketing", "operations")):
            if content.startswith("#") or _plain_section_key(content):
                continue
            facts.append(
                ResumeFact(
                    "role",
                    f"Likely targeting: {re.split(r'[.|;]\s|\s[-–—]\s', content)[0][:80].strip()}",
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

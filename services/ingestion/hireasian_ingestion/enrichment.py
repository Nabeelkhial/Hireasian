from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any

from hireasian_ingestion.fingerprint import normalize_title
from hireasian_ingestion.geo import enrich_geography

EXTRACTION_VERSION = "det-1.4"  # bump when extraction changes: forces a one-time re-enrich

_SENIORITY_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("intern", re.compile(r"\b(intern|internship|trainee)\b", re.I)),
    ("entry", re.compile(r"\b(junior|jr\.?|entry[- ]level|graduate|new grad)\b", re.I)),
    ("mid", re.compile(r"\b(mid[- ]level|intermediate)\b", re.I)),
    ("senior", re.compile(r"\b(senior|sr\.?)\b", re.I)),
    ("staff", re.compile(r"\b(staff|principal|lead)\b", re.I)),
    ("manager", re.compile(r"\b(manager|director|head of|vp\b|vice president)\b", re.I)),
]

_EMPLOYMENT_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("FULL_TIME", re.compile(r"\b(full[- ]?time|permanent|cdi)\b", re.I)),
    ("PART_TIME", re.compile(r"\b(part[- ]?time)\b", re.I)),
    ("CONTRACT", re.compile(r"\b(contract|contractor|freelance|temporary|fixed[- ]term)\b", re.I)),
    ("INTERN", re.compile(r"\b(intern|internship)\b", re.I)),
]

_SKILL_LEXICON = (
    "python",
    "javascript",
    "typescript",
    "react",
    "node",
    "java",
    "kotlin",
    "swift",
    "go",
    "golang",
    "rust",
    "sql",
    "postgres",
    "postgresql",
    "mysql",
    "mongodb",
    "aws",
    "gcp",
    "azure",
    "kubernetes",
    "docker",
    "terraform",
    "fastapi",
    "django",
    "flask",
    "next.js",
    "nextjs",
    "machine learning",
    "ml",
    "data science",
    "product management",
    "figma",
    "c++",
    "c#",
    ".net",
    "php",
    "ruby",
    "rails",
    "vue",
    "angular",
    "graphql",
    "redis",
    "kafka",
    "spark",
    "airflow",
    "dbt",
    "snowflake",
    "tableau",
    "power bi",
    "excel",
    "salesforce",
    "sap",
    "hubspot",
    "seo",
    "google analytics",
    "photoshop",
    "illustrator",
    "jira",
    "pandas",
    "pytorch",
    "tensorflow",
    "llm",
    "flutter",
    "react native",
    "android",
    "ios",
    "linux",
    "ci/cd",
    "selenium",
    "cypress",
)

# Other spellings of one skill: extraction and matching both use the canonical (key) name, so a
# job never lists "go" and "golang" as two requirements and a resume saying either one counts.
SKILL_ALIASES: dict[str, tuple[str, ...]] = {
    "go": ("golang",),
    "postgres": ("postgresql",),
    "next.js": ("nextjs",),
    "machine learning": ("ml",),
    "kubernetes": ("k8s",),
    "react": ("react.js", "reactjs"),
    "node": ("node.js", "nodejs"),
    "power bi": ("powerbi",),
}
_ALIAS_TO_CANON = {a: c for c, al in SKILL_ALIASES.items() for a in al}


def canonical_skill(name: str) -> str:
    key = name.strip().lower()
    return _ALIAS_TO_CANON.get(key, key)

_SALARY_RE = re.compile(
    r"(?P<cur>\$|€|£|USD|EUR|GBP|AED|SAR|SGD|INR|PKR|MYR|QAR)?\s*"
    r"(?P<a>(?:\d{1,3}(?:[,\s]\d{3})+|\d+)(?:\.\d+)?)(?!\d)\s*[kK]?\s*"
    r"(?:-|–|to)\s*"
    r"(?P<cur2>\$|€|£|USD|EUR|GBP|AED|SAR|SGD|INR|PKR|MYR|QAR)?\s*"
    r"(?P<b>(?:\d{1,3}(?:[,\s]\d{3})+|\d+)(?:\.\d+)?)(?!\d)\s*[kK]?",
    re.I,
)

# One figure ("USD 120k+", "$45/hour", "From $120,000"): only with a currency AND a pay signal
# (+, from/starting at, or a per-period unit), so "$2M raised" or a lone "$150,000" never count.
_SINGLE_SALARY_RE = re.compile(
    r"(?P<from>\b(?:from|starting at)\s+)?"
    r"(?P<cur>\$|€|£|USD|EUR|GBP|AED|SAR|SGD|INR|PKR|MYR|QAR)\s*"
    r"(?P<a>(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)(?!\d)\s*(?P<k>[kK])?(?![\w.,]*\s*(?:m\b|mn\b|million|b\b|bn\b|billion))"
    r"\s*(?P<plus>\+)?\s*(?:/\s*|per\s+|an?\s+)?(?P<per>(?:hour|hr|year|yr|annum|month|mo)\b)?",
    re.I,
)

_CURRENCY_MAP = {
    "$": "USD",
    "€": "EUR",
    "£": "GBP",
    "USD": "USD",
    "EUR": "EUR",
    "GBP": "GBP",
    "AED": "AED",
    "SAR": "SAR",
    "SGD": "SGD",
    "INR": "INR",
    "PKR": "PKR",
    "MYR": "MYR",
    "QAR": "QAR",
}


@dataclass(frozen=True)
class EnrichmentResult:
    normalized_title: str
    seniority: str | None
    employment_type: str | None
    workplace_type: str | None
    remote_scope: str | None
    country: str | None
    country_code: str | None
    city: str | None
    region: str | None
    eligible_countries: list[str] | None
    location_confidence: int
    location_provenance: str
    skills: list[str]
    salary_min: float | None
    salary_max: float | None
    salary_currency: str | None
    salary_period: str | None
    extraction_version: str
    source_confidence: int


def _parse_amount(raw: str, had_k: bool) -> float:
    cleaned = raw.replace(",", "").replace(" ", "")
    value = float(cleaned)
    if had_k or (value < 1000 and "k" in raw.lower()):
        # Heuristic: values like 120k
        if value < 1000:
            value *= 1000
    return value


def classify_seniority(title: str, description: str | None = None) -> str | None:
    blob = f"{title} {description or ''}"
    for label, pattern in _SENIORITY_PATTERNS:
        if pattern.search(blob):
            return label
    return None


def classify_employment(title: str, description: str | None = None, raw: dict[str, Any] | None = None) -> str | None:
    if raw:
        for key in ("employmentType", "employment_type", "commitment", "type"):
            val = raw.get(key)
            if isinstance(val, str) and val.strip():
                for label, pattern in _EMPLOYMENT_PATTERNS:
                    if pattern.search(val):
                        return label
    blob = f"{title} {description or ''}"
    for label, pattern in _EMPLOYMENT_PATTERNS:
        if pattern.search(blob):
            return label
    return None


def classify_workplace(location: str | None, title: str, description: str | None = None) -> tuple[str | None, str | None]:
    geo = enrich_geography(location=location, title=title, description=description)
    return geo.workplace_type, geo.remote_scope


def normalize_location_parts(location: str | None) -> tuple[str | None, str | None, str | None, str | None]:
    """Return country, country_code, city, region — never invent beyond aliases."""
    geo = enrich_geography(location=location, title="", description=None)
    return geo.country, geo.country_code, geo.city, geo.region


# Short skill names that are also everyday words: only the capitalised form counts
# ("Go", "ML", "Rust"), never "go-to-market", "go live", "html" or "trust".
_CASED_SKILLS = {
    "go": re.compile(r"(?<![\w-])Go(?![\w-])(?! (?:to|live|above|beyond|deep)\b)"),
    "ml": re.compile(r"(?<![\w-])ML(?![\w-])"),
    "rust": re.compile(r"(?<![\w-])Rust(?![\w-])"),
    "swift": re.compile(r"(?<![\w-])Swift(?![\w-])(?!\s+(?:code|transfer|payment))"),
    "excel": re.compile(r"(?<![\w-])Excel(?![\w-])(?! (?:at|in)\b)"),
    "spark": re.compile(r"(?<![\w-])Spark(?![\w-])"),
    "sap": re.compile(r"(?<![\w-])SAP(?![\w-])"),
    "ios": re.compile(r"(?<![\w-])iOS(?![\w-])"),
}
_SKILL_PATTERNS = {
    skill: _CASED_SKILLS.get(skill) or re.compile(rf"(?<![\w-]){re.escape(skill)}(?![\w-])", re.I)
    for skill in dict.fromkeys((*_SKILL_LEXICON, *_ALIAS_TO_CANON))
}


def extract_skills(title: str, description: str | None) -> list[str]:
    """Whole-word skill mentions, in lexicon order, unique."""
    blob = f"{title} {description or ''}"
    found = (canonical_skill(skill) for skill, pattern in _SKILL_PATTERNS.items() if pattern.search(blob))
    return list(dict.fromkeys(found))


def parse_salary(text: str | None) -> tuple[float | None, float | None, str | None, str | None]:
    if not text:
        return None, None, None, None
    match = _SALARY_RE.search(text)
    if not match:
        return _parse_single_salary(text)
    a_raw = match.group("a")
    b_raw = match.group("b")
    span = match.group(0)
    had_k = bool(re.search(r"[kK]", span))
    try:
        lo = _parse_amount(a_raw, had_k)
        hi = _parse_amount(b_raw, had_k)
    except ValueError:
        return None, None, None, None
    if lo > hi:
        lo, hi = hi, lo
    # Suspicious: reject absurd ranges without fabricating replacements
    if hi > 10_000_000 or lo < 0:
        return None, None, None, None
    cur = match.group("cur") or match.group("cur2")
    if not cur:  # a bare "18-27" is an age, headcount or percentage, not pay
        return None, None, None, None
    currency = _CURRENCY_MAP.get((cur or "").upper() if cur and len(cur) > 1 else (cur or ""), None)
    if cur in _CURRENCY_MAP:
        currency = _CURRENCY_MAP[cur]
    period = "YEAR"
    if re.search(r"\b(hour|hourly|/hr)\b", text, re.I):
        period = "HOUR"
    elif re.search(r"\b(month|monthly|/mo)\b", text, re.I):
        period = "MONTH"
    if period == "YEAR" and hi < 1000:  # "$50-75" with no period: unknown unit, don't guess
        return None, None, None, None
    return lo, hi, currency, period


def _parse_single_salary(text: str) -> tuple[float | None, float | None, str | None, str | None]:
    for m in _SINGLE_SALARY_RE.finditer(text):
        per = (m.group("per") or "").lower()
        if not (m.group("plus") or m.group("from") or per):
            continue
        value = _parse_amount(m.group("a"), bool(m.group("k")))
        period = "HOUR" if per in {"hour", "hr"} else "MONTH" if per in {"month", "mo"} else "YEAR"
        if period == "YEAR" and value < 1000:
            continue
        cur = m.group("cur")
        currency = _CURRENCY_MAP.get(cur) or _CURRENCY_MAP.get(cur.upper())
        open_ended = bool(m.group("plus") or m.group("from"))
        return value, (None if open_ended else value), currency, period
    return None, None, None, None


def enrich_job(
    *,
    title: str,
    company_name: str,
    location: str | None,
    description: str | None,
    raw: dict[str, Any] | None = None,
) -> EnrichmentResult:
    geo = enrich_geography(location=location, title=title, description=description)
    salary_min, salary_max, currency, period = parse_salary(
        f"{title} {description or ''}"
    )
    if salary_min is None and raw and source_salary_text(raw):
        salary_min, salary_max, currency, period = parse_salary(source_salary_text(raw))
    # Prefer structured salary from raw when present (still no invention)
    if raw:
        for amin, amax in (("salary_min", "salary_max"), ("salaryMin", "salaryMax")):
            if raw.get(amin) is not None and raw.get(amax) is not None:
                try:
                    salary_min = float(raw[amin])
                    salary_max = float(raw[amax])
                except (TypeError, ValueError):
                    pass
        for key in ("salary_currency", "currency", "salaryCurrency"):
            if isinstance(raw.get(key), str) and raw[key].strip():
                currency = raw[key].strip().upper()[:8]
                break

    confidence = 40
    if geo.country_code:
        confidence += 15
    if geo.workplace_type:
        confidence += 10
    if salary_min is not None:
        confidence += 10
    seniority = classify_seniority(title, description)
    if seniority:
        confidence += 10
    employment = classify_employment(title, description, raw)
    if employment:
        confidence += 10
    skills = extract_skills(title, description)
    if skills:
        confidence += min(15, 3 * len(skills))
    confidence = min(100, max(confidence, geo.location_confidence // 2 + confidence // 2))

    return EnrichmentResult(
        normalized_title=normalize_title(title) or title.strip().lower(),
        seniority=seniority,
        employment_type=employment,
        workplace_type=geo.workplace_type,
        remote_scope=geo.remote_scope,
        country=geo.country,
        country_code=geo.country_code,
        city=geo.city,
        region=geo.region,
        eligible_countries=geo.eligible_countries,
        location_confidence=geo.location_confidence,
        location_provenance=geo.location_provenance,
        skills=skills,
        salary_min=salary_min,
        salary_max=salary_max,
        salary_currency=currency,
        salary_period=period,
        extraction_version=f"{EXTRACTION_VERSION}+{geo.extraction_version}",
        source_confidence=min(100, confidence),
    )


# Source-provided facts that the deterministic text parsers can't see.
# ponytail: covers the keys our native adapters actually return; add a key when a provider shows up empty.
_POSTED_KEYS = ("publishedAt", "first_published", "published_on", "releasedDate", "createdAt", "created_at", "published")
_DEPT_KEYS = ("department", "departments", "categories", "team")
_WORKPLACE = {"remote": "remote", "hybrid": "hybrid", "onsite": "onsite", "on-site": "onsite", "on_site": "onsite"}


def posted_at(raw: dict[str, Any]) -> datetime | None:
    for key in _POSTED_KEYS:
        v = raw.get(key)
        if v in (None, ""):
            continue
        try:
            if isinstance(v, (int, float)) or str(v).isdigit():  # Lever: epoch millis
                return datetime.fromtimestamp(int(v) / 1000, tz=timezone.utc)
            dt = datetime.fromisoformat(str(v).replace("Z", "+00:00"))
            return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
        except (ValueError, OverflowError, OSError):
            continue
    # Workday lists only say "Posted Today / Yesterday / 3 Days Ago / 30+ Days Ago".
    rel = re.search(r"posted (today|yesterday|(\d+)\+? days? ago)", str(raw.get("postedOn") or ""), re.I)
    if rel:
        days = 0 if rel.group(1).lower() == "today" else 1 if rel.group(1).lower() == "yesterday" else int(rel.group(2))
        return datetime.now(timezone.utc) - timedelta(days=days)
    return None


def department_of(raw: dict[str, Any]) -> str | None:
    for key in _DEPT_KEYS:
        v = raw.get(key)
        if isinstance(v, list) and v and isinstance(v[0], dict):  # Greenhouse departments[]
            v = v[0].get("name")
        elif isinstance(v, dict):  # Lever categories / SmartRecruiters department
            v = v.get("department") or v.get("team") or v.get("label") or v.get("name")
        if isinstance(v, str) and v.strip():
            return v.strip()[:128]
    return None


def source_workplace(raw: dict[str, Any]) -> str | None:
    v = raw.get("workplaceType")
    return _WORKPLACE.get(str(v).strip().lower()) if v else None


def source_salary_text(raw: dict[str, Any]) -> str | None:
    comp = raw.get("compensation")  # Ashby: {"compensationTierSummary": "€65K – €80K"}
    return comp.get("compensationTierSummary") if isinstance(comp, dict) else None

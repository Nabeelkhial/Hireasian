from __future__ import annotations

import re
from dataclasses import dataclass, field

from hireasian_ingestion.urls import is_valid_http_url

_SCAM_HINTS = re.compile(
    r"\b(whatsapp only|send crypto|wire transfer|guaranteed income|"
    r"work from home \$\$\$|no experience high pay|telegram @)\b",
    re.I,
)
_NON_JOB_HINTS = re.compile(
    r"\b(we are hiring!{2,}|click here to apply now!!!|newsletter signup)\b",
    re.I,
)


@dataclass
class QualityResult:
    score: int
    issues: list[str] = field(default_factory=list)
    quarantine: bool = False
    quarantine_reason: str | None = None


def assess_job_quality(
    *,
    title: str | None,
    company_name: str | None,
    apply_url: str | None,
    description: str | None,
    salary_min: float | None = None,
    salary_max: float | None = None,
) -> QualityResult:
    """Score 0–100. Quarantine only for hard failures / scam signals — not missing optionals."""
    issues: list[str] = []
    score = 100
    quarantine = False
    reason: str | None = None

    if not title or not title.strip():
        issues.append("missing_title")
        score -= 50
        quarantine = True
        reason = "missing_title"
    elif len(title.strip()) < 3:
        issues.append("title_too_short")
        score -= 20
        quarantine = True
        reason = "title_too_short"

    if not company_name or not company_name.strip():
        issues.append("missing_company")
        score -= 40
        quarantine = True
        reason = reason or "missing_company"

    if not is_valid_http_url(apply_url):
        issues.append("invalid_apply_url")
        score -= 40
        quarantine = True
        reason = reason or "invalid_apply_url"

    if not description or not description.strip():
        issues.append("empty_description")
        score -= 15  # optional-ish: do not quarantine alone
    elif len(description.strip()) < 40:
        issues.append("thin_description")
        score -= 10

    blob = f"{title or ''} {description or ''}"
    if _SCAM_HINTS.search(blob):
        issues.append("scam_signals")
        score -= 60
        quarantine = True
        reason = "scam_signals"
    if _NON_JOB_HINTS.search(blob):
        issues.append("non_job_ad_signals")
        score -= 25

    if salary_min is not None and salary_max is not None:
        if salary_min > salary_max:
            issues.append("salary_min_gt_max")
            score -= 15
        if salary_max > 5_000_000 and (salary_min or 0) < 1000:
            issues.append("suspicious_compensation")
            score -= 20

    score = max(0, min(100, score))
    return QualityResult(
        score=score,
        issues=issues,
        quarantine=quarantine,
        quarantine_reason=reason if quarantine else None,
    )

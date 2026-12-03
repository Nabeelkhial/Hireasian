from __future__ import annotations

from typing import Any, TypedDict

PROTECTED_KEYS = frozenset(
    {
        "name",
        "photo",
        "age",
        "gender",
        "ethnicity",
        "religion",
        "nationality",
        "first",
        "last",
        "email",
        "phone",
    }
)

VALID_SOURCES = frozenset({"resume", "user_entered", "ai_guessed", "linkedin_import"})


class FactDict(TypedDict, total=False):
    kind: str
    value: str
    source: str
    confirmed: bool
    evidence: str
    # Legacy fields kept for mobile compatibility during migration
    section: str
    text: str


def normalize_facts(raw: list[Any]) -> list[dict[str, Any]]:
    """Ensure every fact has source, confirmed, evidence."""
    out: list[dict[str, Any]] = []
    for item in raw or []:
        if not isinstance(item, dict):
            continue
        value = str(item.get("value") or item.get("text") or "").strip()
        if not value:
            continue
        kind = str(item.get("kind") or item.get("section") or "other").strip().lower()
        source = str(item.get("source") or "resume").strip()
        if source not in VALID_SOURCES:
            source = "resume"
        confirmed = bool(item.get("confirmed", source == "resume" and kind != "roles"))
        # ai_guessed defaults unconfirmed
        if source == "ai_guessed" and "confirmed" not in item:
            confirmed = False
        evidence = str(item.get("evidence") or "").strip()
        section = str(item.get("section") or kind.title())
        out.append(
            {
                "kind": kind,
                "value": value,
                "source": source,
                "confirmed": confirmed,
                "evidence": evidence,
                "section": section,
                "text": value,
            }
        )
    return out


def confirmed_facts(facts: list[Any]) -> list[dict[str, Any]]:
    return [f for f in normalize_facts(facts) if f.get("confirmed")]


def scrubbed_profile_view(
    profile: dict[str, Any] | None,
    facts: list[Any] | None = None,
) -> dict[str, Any]:
    """Profile view for matching/ranking — no protected attributes.

    A unit test fails the build if protected keys appear in ranking inputs.
    """
    profile = dict(profile or {})
    safe = {k: v for k, v in profile.items() if k not in PROTECTED_KEYS}

    confirmed = confirmed_facts(facts or [])
    skills = list(safe.get("skills") or [])
    roles = list(safe.get("roles") or [])
    for f in confirmed:
        kind = f["kind"]
        val = f["value"]
        if kind in {"skill", "skills"} and val not in skills:
            skills.append(val)
        if kind in {"role", "roles"} and val not in roles:
            roles.append(val)
    if skills:
        safe["skills"] = skills[:40]
    if roles:
        safe["roles"] = roles[:20]
    return safe

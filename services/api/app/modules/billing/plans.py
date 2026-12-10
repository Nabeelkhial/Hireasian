from __future__ import annotations

import os
from typing import Any

# Launch caps from system design (recalculate from measured token price later).
PLAN_MONTHLY = "monthly"
PLAN_QUARTERLY = "quarterly"
PLAN_YEARLY = "yearly"
PLAN_DIAMOND = "diamond"

PLAN_CAPS: dict[str, int] = {
    PLAN_MONTHLY: 10,
    PLAN_QUARTERLY: 10,
    PLAN_YEARLY: 10,
    PLAN_DIAMOND: 50,
}

# Localized store strings — never hard-code a single currency amount in UI copy paths.
LOCALIZED_PRICES: dict[str, str] = {
    PLAN_MONTHLY: "Price from App Store",
    PLAN_QUARTERLY: "Price from App Store",
    PLAN_YEARLY: "Price from App Store",
    PLAN_DIAMOND: "Price from App Store",
}


def free_launch() -> bool:
    """HIREASIAN_FREE_LAUNCH=1: everyone gets every feature free, with a fair-use daily cap."""
    return (os.getenv("HIREASIAN_FREE_LAUNCH") or "").strip().lower() in ("1", "true", "yes", "on")


def free_daily_cap() -> int:
    try:
        return max(1, int(os.getenv("FREE_DAILY_APPLICATION_CAP") or 10))
    except ValueError:
        return 10


def daily_cap_for(plan: str | None) -> int:
    if free_launch():
        return max(free_daily_cap(), PLAN_CAPS.get(plan or "", 0))
    if not plan:
        return 0
    return PLAN_CAPS.get(plan, 0)


def has_active_plan(candidate: Any) -> bool:
    if free_launch():
        return True
    plan = getattr(candidate, "plan", None) or None
    return bool(plan) and daily_cap_for(plan) > 0

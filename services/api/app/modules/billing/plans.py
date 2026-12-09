from __future__ import annotations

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


def daily_cap_for(plan: str | None) -> int:
    if not plan:
        return 0
    return PLAN_CAPS.get(plan, 0)


def has_active_plan(candidate: Any) -> bool:
    plan = getattr(candidate, "plan", None) or None
    return bool(plan) and daily_cap_for(plan) > 0

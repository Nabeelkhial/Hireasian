from __future__ import annotations

from hireasian_ingestion.adapters.ashby import AshbyAdapter
from hireasian_ingestion.adapters.ats_scrapers_bridge import AtsScrapersAdapter, ats_scrapers_available
from hireasian_ingestion.adapters.base import BoardRef, SourceAdapter, SUPPORTED_PROVIDERS
from hireasian_ingestion.adapters.feeds import FEEDS, FeedAdapter
from hireasian_ingestion.adapters.greenhouse import GreenhouseAdapter
from hireasian_ingestion.adapters.lever import LeverAdapter
from hireasian_ingestion.adapters.personio import PersonioAdapter
from hireasian_ingestion.adapters.remoteok import RemoteOkAdapter
from hireasian_ingestion.adapters.smartrecruiters import SmartRecruitersAdapter
from hireasian_ingestion.adapters.workable import WorkableAdapter
from hireasian_ingestion.adapters.workday import WorkdayAdapter

# Providers with first-party HTTP adapters (no optional deps).
_NATIVE = {
    "greenhouse": GreenhouseAdapter,
    "lever": LeverAdapter,
    "ashby": AshbyAdapter,
    "smartrecruiters": SmartRecruitersAdapter,
    "remoteok": RemoteOkAdapter,
    "workday": WorkdayAdapter,
    "personio": PersonioAdapter,
    "workable": WorkableAdapter,
}

# Prefer ats-scrapers when installed for heavier / remaining ATS.
_ATS_SCRAPERS_PROVIDERS = (
    "bamboohr",
    "icims",
    "jobvite",
)


def get_adapter(provider: str) -> SourceAdapter:
    key = provider.strip().lower()
    if key in _NATIVE:
        return _NATIVE[key]()
    if key in FEEDS:
        return FeedAdapter(key)
    if key in _ATS_SCRAPERS_PROVIDERS:
        return AtsScrapersAdapter(key)
    # Fall through: try ats-scrapers for unknown registered providers.
    if ats_scrapers_available():
        return AtsScrapersAdapter(key)
    raise ValueError(
        f"Unsupported provider '{provider}'. "
        f"Native: {sorted(_NATIVE)}. "
        f"Via ats-scrapers: {list(_ATS_SCRAPERS_PROVIDERS)}"
    )


__all__ = [
    "AshbyAdapter",
    "AtsScrapersAdapter",
    "BoardRef",
    "GreenhouseAdapter",
    "LeverAdapter",
    "PersonioAdapter",
    "RemoteOkAdapter",
    "SmartRecruitersAdapter",
    "WorkableAdapter",
    "WorkdayAdapter",
    "SourceAdapter",
    "SUPPORTED_PROVIDERS",
    "ats_scrapers_available",
    "get_adapter",
]

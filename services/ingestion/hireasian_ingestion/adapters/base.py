from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol

from hireasian_ingestion.normalize import NormalizedJob


@dataclass(frozen=True)
class BoardRef:
    """Minimal board identity passed to adapters."""

    provider: str
    board_identifier: str
    company_name: str
    careers_page: str | None = None


class SourceAdapter(Protocol):
    """Fetch + normalize jobs for one registered board. Must not raise across providers."""

    provider: str

    def fetch_normalized(self, board: BoardRef) -> list[NormalizedJob]:
        """Return normalized jobs. Raise only for this board's hard failure."""
        ...


SUPPORTED_PROVIDERS = (
    "greenhouse",
    "lever",
    "ashby",
    "smartrecruiters",
    "remoteok",
    "workable",
    "bamboohr",
    "workday",
    "icims",
    "jobvite",
    "personio",
    "recruitee",
    "breezy",
    "pinpoint",
    "rippling",
    "teamtailor",
    "jazzhr",
)

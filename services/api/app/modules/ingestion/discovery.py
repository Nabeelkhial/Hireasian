"""Verified board registration helpers — never invent board identifiers."""

from __future__ import annotations

import logging
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

import httpx
from sqlalchemy.orm import Session

from hireasian_ingestion.registry import RegisterBoardInput, register_board

logger = logging.getLogger(__name__)

USER_AGENT = "HireAsianDiscovery/0.1 (+https://openjobclaw.org)"


@dataclass(frozen=True)
class CandidateBoard:
    company_name: str
    provider: str
    board_identifier: str
    careers_page: str
    website: str | None = None
    industry: str | None = None
    company_location: str | None = None
    countries_hiring: tuple[str, ...] = ()
    discovery_source: str = "manual_verified"
    verification_status: str = "verified"


# Curated, publicly known ATS board identifiers (Asia/MENA priority + global remote).
# Each must pass verify_board_alive() before registration in production seed paths.
VERIFIED_SEED_CANDIDATES: tuple[CandidateBoard, ...] = (
    CandidateBoard(
        "Stripe",
        "greenhouse",
        "stripe",
        "https://boards.greenhouse.io/stripe",
        "https://stripe.com",
        "Fintech",
        "Global",
        ("SG", "IN", "AE", "REMOTE"),
        "curated_public_ats",
    ),
    CandidateBoard(
        "Anthropic",
        "greenhouse",
        "anthropic",
        "https://boards.greenhouse.io/anthropic",
        "https://anthropic.com",
        "AI",
        "Global",
        ("SG", "IN", "REMOTE"),
        "curated_public_ats",
    ),
    CandidateBoard(
        "Careem",
        "greenhouse",
        "careem",
        "https://boards.greenhouse.io/careem",
        "https://careem.com",
        "Mobility",
        "Dubai",
        ("AE", "SA", "PK", "QA"),
        "curated_public_ats",
    ),
    CandidateBoard(
        "Spotify",
        "lever",
        "spotify",
        "https://jobs.lever.co/spotify",
        "https://spotify.com",
        "Media",
        "Global",
        ("SG", "IN", "REMOTE"),
        "curated_public_ats",
    ),
    CandidateBoard(
        "RemoteOK",
        "remoteok",
        "feed",
        "https://remoteok.com/api",
        "https://remoteok.com",
        "Remote",
        "Worldwide",
        ("REMOTE",),
        "public_feed",
    ),
)


def verify_board_alive(candidate: CandidateBoard, *, timeout: float = 20.0) -> tuple[bool, str]:
    """Probe the public ATS endpoint. Returns (ok, detail)."""
    headers = {"User-Agent": USER_AGENT}
    try:
        with httpx.Client(timeout=timeout, headers=headers, follow_redirects=True) as client:
            if candidate.provider == "greenhouse":
                url = f"https://boards-api.greenhouse.io/v1/boards/{candidate.board_identifier}/jobs"
                r = client.get(url, params={"content": "true"})
                if r.status_code != 200:
                    return False, f"http_{r.status_code}"
                data = r.json()
                jobs = data.get("jobs") if isinstance(data, dict) else None
                if not isinstance(jobs, list):
                    return False, "invalid_payload"
                return True, f"jobs={len(jobs)}"
            if candidate.provider == "lever":
                url = f"https://api.lever.co/v0/postings/{candidate.board_identifier}"
                r = client.get(url, params={"mode": "json"})
                if r.status_code != 200:
                    return False, f"http_{r.status_code}"
                data = r.json()
                if not isinstance(data, list):
                    return False, "invalid_payload"
                return True, f"jobs={len(data)}"
            if candidate.provider == "remoteok":
                r = client.get("https://remoteok.com/api")
                if r.status_code != 200:
                    return False, f"http_{r.status_code}"
                data = r.json()
                if not isinstance(data, list) or len(data) < 2:
                    return False, "invalid_payload"
                return True, f"jobs={max(0, len(data) - 1)}"
            if candidate.provider == "ashby":
                # GraphQL probe — presence of data key is enough for liveness
                r = client.post(
                    "https://jobs.ashbyhq.com/api/non-user-graphql?op=ApiJobBoardWithTeams",
                    json={
                        "operationName": "ApiJobBoardWithTeams",
                        "variables": {
                            "organizationHostedJobsPageName": candidate.board_identifier
                        },
                        "query": "query ApiJobBoardWithTeams($organizationHostedJobsPageName: String!) { jobBoard: jobBoardWithTeams(organizationHostedJobsPageName: $organizationHostedJobsPageName) { jobPostings { id } } }",
                    },
                )
                if r.status_code != 200:
                    return False, f"http_{r.status_code}"
                payload = r.json()
                board = (payload.get("data") or {}).get("jobBoard") if isinstance(payload, dict) else None
                if not isinstance(board, dict):
                    return False, "invalid_payload"
                jobs = board.get("jobPostings") or []
                return True, f"jobs={len(jobs)}"
            if candidate.provider == "smartrecruiters":
                url = f"https://api.smartrecruiters.com/v1/companies/{candidate.board_identifier}/postings"
                r = client.get(url, params={"limit": 10})
                if r.status_code != 200:
                    return False, f"http_{r.status_code}"
                data = r.json()
                content = data.get("content") if isinstance(data, dict) else None
                if not isinstance(content, list):
                    return False, "invalid_payload"
                return True, f"jobs={len(content)}"
    except Exception as exc:  # noqa: BLE001
        return False, str(exc)
    return False, "unsupported_provider"


def register_verified_candidate(
    session: Session,
    candidate: CandidateBoard,
    *,
    require_live: bool = True,
) -> dict[str, Any]:
    detail = "skipped_probe"
    if require_live:
        ok, detail = verify_board_alive(candidate)
        if not ok:
            logger.warning(
                "board_verify_failed provider=%s board=%s detail=%s",
                candidate.provider,
                candidate.board_identifier,
                detail,
            )
            return {
                "registered": False,
                "reason": "verify_failed",
                "detail": detail,
                "provider": candidate.provider,
                "board": candidate.board_identifier,
            }

    board, created = register_board(
        session,
        RegisterBoardInput(
            company_name=candidate.company_name,
            provider=candidate.provider,
            board_identifier=candidate.board_identifier,
            website=candidate.website,
            careers_page=candidate.careers_page,
            industry=candidate.industry,
            company_location=candidate.company_location,
            countries_hiring=list(candidate.countries_hiring) or None,
            verification_status=candidate.verification_status,
            is_active=True,
            metadata_json={"discovery_probe": detail},
        ),
    )
    board.discovery_source = candidate.discovery_source
    board.last_discovery_at = datetime.now(timezone.utc)
    if board.next_sync_at is None:
        board.next_sync_at = datetime.now(timezone.utc)
    session.add(board)
    session.commit()
    return {
        "registered": True,
        "created": created,
        "id": str(board.id),
        "provider": board.provider,
        "board": board.board_identifier,
        "detail": detail,
    }


def seed_verified_boards(session: Session, *, require_live: bool = True) -> dict[str, Any]:
    results = [
        register_verified_candidate(session, c, require_live=require_live)
        for c in VERIFIED_SEED_CANDIDATES
    ]
    return {
        "attempted": len(results),
        "registered": sum(1 for r in results if r.get("registered")),
        "created": sum(1 for r in results if r.get("created")),
        "failed": sum(1 for r in results if not r.get("registered")),
        "results": results,
    }

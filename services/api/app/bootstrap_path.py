"""Ensure ``hireasian_ingestion`` is importable without a manual PYTHONPATH.

Docker copies the package into ``/app/hireasian_ingestion``. Local/dev runs
resolve the monorepo sibling ``services/ingestion``.
"""

from __future__ import annotations

import sys
from pathlib import Path

_API_ROOT = Path(__file__).resolve().parents[1]  # services/api
_INGESTION_ROOT = _API_ROOT.parent / "ingestion"


def ensure_ingestion_on_path() -> None:
    if "hireasian_ingestion" in sys.modules:
        return
    try:
        import hireasian_ingestion  # noqa: F401

        return
    except ModuleNotFoundError:
        pass
    if _INGESTION_ROOT.is_dir() and str(_INGESTION_ROOT) not in sys.path:
        sys.path.insert(0, str(_INGESTION_ROOT))

#!/usr/bin/env python3
"""Measure marketplace endpoint latency against a running API.

Usage:
  HIREASIAN_OPS_TOKEN=... python scripts/benchmark_marketplace.py

Does not invent traffic — only measures the process under test.
"""

from __future__ import annotations

import json
import os
import statistics
import time
import urllib.error
import urllib.request
from typing import Any

BASE = os.getenv("API_BASE", "http://localhost:8000").rstrip("/")
OPS = (os.getenv("HIREASIAN_OPS_TOKEN") or "").strip()


def timed(path: str, *, headers: dict[str, str] | None = None, n: int = 21) -> dict[str, Any]:
    samples: list[float] = []
    errors = 0
    for _ in range(n):
        req = urllib.request.Request(
            f"{BASE}{path}",
            headers=headers or {},
            method="GET",
        )
        t0 = time.perf_counter()
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                resp.read()
                if resp.status >= 400:
                    errors += 1
        except Exception:
            errors += 1
        samples.append((time.perf_counter() - t0) * 1000)
    samples_sorted = sorted(samples)
    p50 = samples_sorted[len(samples_sorted) // 2]
    p95 = samples_sorted[max(0, int(len(samples_sorted) * 0.95) - 1)]
    return {
        "path": path,
        "n": n,
        "p50_ms": round(p50, 2),
        "p95_ms": round(p95, 2),
        "mean_ms": round(statistics.mean(samples), 2),
        "error_rate": round(errors / n, 4),
    }


def main() -> None:
    headers = {"X-Ops-Token": OPS} if OPS else {}
    results = []
    for path in [
        "/api/v1/health",
        "/api/v1/jobs?limit=20",
        "/api/v1/marketplace/taxonomy",
        "/api/v1/marketplace/inventory",
        "/api/v1/marketplace/funnels/candidate?days=30",
        "/api/v1/marketplace/funnels/employer?days=30",
    ]:
        h = headers if path.startswith("/api/v1/marketplace/") and "taxonomy" not in path else (
            headers if "inventory" in path or "funnels" in path else {}
        )
        if ("inventory" in path or "funnels" in path) and not OPS:
            results.append({"path": path, "skipped": True, "reason": "HIREASIAN_OPS_TOKEN required"})
            continue
        results.append(timed(path, headers=h if ("inventory" in path or "funnels" in path) else {}))

    out = {
        "api_base": BASE,
        "results": results,
        "note": "Local measurement only — not a production SLA claim",
    }
    print(json.dumps(out, indent=2))


if __name__ == "__main__":
    main()

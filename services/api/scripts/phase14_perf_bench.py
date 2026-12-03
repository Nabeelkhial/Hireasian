#!/usr/bin/env python3
"""Controlled concurrency bench for try_complete_llm (mocked by default).

Set PHASE14_LIVE=1 and GROQ_API_KEY only after key rotation to measure live provider latency.
Never prints secrets. Does not intentionally exhaust free-tier quota.
"""

from __future__ import annotations

import json
import os
import statistics
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))


def _percentile(vals: list[float], p: float) -> float:
    if not vals:
        return 0.0
    ordered = sorted(vals)
    k = (len(ordered) - 1) * (p / 100.0)
    f = int(k)
    c = min(f + 1, len(ordered) - 1)
    if f == c:
        return ordered[f]
    return ordered[f] + (ordered[c] - ordered[f]) * (k - f)


def run_batch(n: int, live: bool) -> dict[str, Any]:
    from app.modules.llm.provider import try_complete_llm

    latencies: list[float] = []
    errors = 0
    tokens_in = 0
    tokens_out = 0

    def one(_: int) -> dict[str, Any]:
        t0 = time.perf_counter()
        out = try_complete_llm(
            task="phase14_perf",
            system="Reply briefly.",
            user_prompt="Reply with exactly: P14",
            max_tokens=16,
        )
        ms = (time.perf_counter() - t0) * 1000
        return {"out": out, "app_latency_ms": ms}

    with ThreadPoolExecutor(max_workers=n) as pool:
        futs = [pool.submit(one, i) for i in range(n)]
        for f in as_completed(futs):
            row = f.result()
            out = row["out"]
            latencies.append(row["app_latency_ms"])
            if out.get("status") != "ok":
                errors += 1
            else:
                tokens_in += int(out.get("tokens_in") or 0)
                tokens_out += int(out.get("tokens_out") or 0)
                # Prefer provider-reported duration when present
                if out.get("duration_ms") is not None:
                    # Keep app wall time in latencies; note provider separately below
                    pass

    return {
        "concurrency": n,
        "mode": "live" if live else "mocked",
        "n": n,
        "error_rate": errors / n if n else 0,
        "app_latency_ms_p50": round(_percentile(latencies, 50), 2),
        "app_latency_ms_p95": round(_percentile(latencies, 95), 2),
        "tokens_in_total": tokens_in,
        "tokens_out_total": tokens_out,
        "note": "app_latency includes local overhead; provider duration_ms is separate when live",
    }


def main() -> int:
    live = (os.getenv("PHASE14_LIVE") or "").strip() in ("1", "true", "yes")
    if not live:
        import urllib.request

        class Resp:
            headers = {"x-request-id": "bench"}

            def read(self):
                return json.dumps(
                    {
                        "id": "chatcmpl-bench",
                        "model": "qwen/qwen3.8-27b",
                        "choices": [{"message": {"content": "P14"}}],
                        "usage": {
                            "prompt_tokens": 12,
                            "completion_tokens": 2,
                            "total_tokens": 14,
                        },
                    }
                ).encode()

            def __enter__(self):
                return self

            def __exit__(self, *a):
                return False

        os.environ["GROQ_API_KEY"] = "gsk_test_bench"
        os.environ["AI_PROVIDER"] = "groq"
        os.environ["AI_MODEL"] = "qwen/qwen3.8-27b"
        urllib.request.urlopen = lambda *a, **k: Resp()  # type: ignore[assignment]
    else:
        if not (os.getenv("GROQ_API_KEY") or "").strip():
            print(json.dumps({"status": "blocked", "detail": "GROQ_API_KEY missing for live bench"}))
            return 2
        os.environ.setdefault("AI_PROVIDER", "groq")
        os.environ.setdefault("AI_MODEL", "qwen/qwen3.8-27b")

    results = [run_batch(1, live), run_batch(5, live), run_batch(10, live)]
    print(json.dumps({"results": results, "live": live}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

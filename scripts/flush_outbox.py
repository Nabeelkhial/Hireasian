#!/usr/bin/env python3
"""Drain pending outbox rows (dev/ops). Uses the running API or local DB.

  python3 scripts/flush_outbox.py
  python3 scripts/flush_outbox.py --url http://127.0.0.1:8000
"""
from __future__ import annotations

import argparse
import json
import sys
import urllib.error
import urllib.request


def main() -> int:
    parser = argparse.ArgumentParser(description="Flush OpenJobClaw outbox")
    parser.add_argument("--url", default="http://127.0.0.1:8000", help="API base URL")
    args = parser.parse_args()
    req = urllib.request.Request(
        f"{args.url.rstrip('/')}/api/v1/ops/outbox/flush",
        method="POST",
        headers={"Accept": "application/json"},
        data=b"",
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            body = json.loads(resp.read().decode())
            print(f"published={body.get('published', 0)}")
            return 0
    except urllib.error.URLError as e:
        print(f"FAIL: {e}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())

import pytest
from fastapi import HTTPException

from app.modules import rate_limit


class FakeRedis:
    def __init__(self, fail=False):
        self.counts, self.fail = {}, fail

    def incr(self, key):
        if self.fail:
            raise ConnectionError("down")
        self.counts[key] = self.counts.get(key, 0) + 1
        return self.counts[key]

    def expire(self, key, seconds):
        pass


def test_redis_window_is_shared_and_falls_back(monkeypatch):
    monkeypatch.delenv("HIREASIAN_DISABLE_RATE_LIMIT", raising=False)
    shared = FakeRedis()
    monkeypatch.setattr(rate_limit, "redis_client", lambda: shared)
    for _ in range(3):
        rate_limit.check_rate_limit("login:1.2.3.4", limit=3, window_seconds=60)
    with pytest.raises(HTTPException) as exc:
        rate_limit.check_rate_limit("login:1.2.3.4", limit=3, window_seconds=60)
    assert exc.value.status_code == 429

    # Redis down: in-process limiter still enforces.
    rate_limit.reset_rate_limits()
    monkeypatch.setattr(rate_limit, "redis_client", lambda: FakeRedis(fail=True))
    monkeypatch.setattr(rate_limit, "mark_redis_down", lambda exc: None)
    rate_limit.check_rate_limit("k", limit=1, window_seconds=60)
    with pytest.raises(HTTPException):
        rate_limit.check_rate_limit("k", limit=1, window_seconds=60)

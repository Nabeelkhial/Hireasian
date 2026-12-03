"""HTTP security headers + global IP rate limit (prod-safe defaults)."""

from __future__ import annotations

import os

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from app.modules.rate_limit import check_rate_limit, client_ip

# Paths excluded from the global IP bucket (liveness + docs probes).
_EXEMPT_PREFIXES = (
    "/api/v1/health",
    "/docs",
    "/openapi.json",
    "/redoc",
)


def _env_name() -> str:
    return (os.getenv("HIREASIAN_ENV") or os.getenv("ENV") or "development").strip().lower()


def _global_limit() -> tuple[int, int]:
    """(limit, window_seconds) for the global IP bucket."""
    try:
        limit = int((os.getenv("HIREASIAN_GLOBAL_RATE_LIMIT") or "120").strip())
    except ValueError:
        limit = 120
    try:
        window = int((os.getenv("HIREASIAN_GLOBAL_RATE_WINDOW") or "60").strip())
    except ValueError:
        window = 60
    return max(1, limit), max(1, window)


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next) -> Response:
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault(
            "Permissions-Policy",
            "camera=(), microphone=(), geolocation=()",
        )
        # HSTS only when explicitly running as production behind TLS.
        if _env_name() in {"production", "prod"}:
            response.headers.setdefault(
                "Strict-Transport-Security",
                "max-age=31536000; includeSubDomains",
            )
        return response


class GlobalRateLimitMiddleware(BaseHTTPMiddleware):
    """Per-IP sliding window for all API traffic (auth endpoints keep tighter limits)."""

    async def dispatch(self, request: Request, call_next) -> Response:
        path = request.url.path
        if any(path == p or path.startswith(p + "/") for p in _EXEMPT_PREFIXES):
            return await call_next(request)
        if not path.startswith("/api/"):
            return await call_next(request)

        limit, window = _global_limit()
        ip = client_ip(request)
        from fastapi import HTTPException

        try:
            check_rate_limit(f"global_ip:{ip}", limit=limit, window_seconds=window)
        except HTTPException as exc:
            if exc.status_code == 429:
                return JSONResponse(
                    status_code=429,
                    content={"detail": exc.detail},
                    headers={"Retry-After": str(window)},
                )
            raise
        return await call_next(request)

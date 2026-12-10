import logging

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.middleware.request_context import RequestContextMiddleware


def test_unhandled_error_logged_with_request_id(caplog):
    app = FastAPI()
    app.add_middleware(RequestContextMiddleware)

    @app.get("/boom")
    def boom():
        raise RuntimeError("boom")

    with caplog.at_level(logging.ERROR, logger="hireasian.access"):
        r = TestClient(app, raise_server_exceptions=False).get("/boom", headers={"x-request-id": "req-123"})
    assert r.status_code == 500
    rec = next(r for r in caplog.records if "unhandled_error" in r.getMessage())
    assert "req-123" in rec.getMessage() and rec.exc_info

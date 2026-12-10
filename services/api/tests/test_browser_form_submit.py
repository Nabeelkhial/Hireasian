"""Auto-submit against a LOCAL fixture form only. Never point this at a real employer."""

import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import os

import pytest

pytest.importorskip("playwright.sync_api")

from app.modules.autonomous_apply.adapters.browser_form import fill_and_submit, value_for  # noqa: E402

FORM = (Path(__file__).parent / "fixtures" / "apply_forms" / "greenhouse.html").read_text()
EXTRAS = {
    "/ok": "",
    "/captcha": '<div class="g-recaptcha" data-sitekey="x"></div>',
    "/unknown": '<label for="visa">Do you require visa sponsorship? *</label><input id="visa" name="visa" required>',
}
SNAP = {"first": "Mei", "last": "Tan", "email": "mei@example.com", "phone": "+65 5555 0000", "profile": {}}


@pytest.fixture(scope="module")
def server():
    received = []

    class H(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def do_GET(self):
            body = FORM.replace("__EXTRA__", EXTRAS.get(self.path, "")) if self.path in EXTRAS else (
                "<h1>Thank you for applying!</h1>" if self.path == "/confirmation" else "")
            self.send_response(200 if body else 404)
            self.send_header("Content-Type", "text/html")
            self.end_headers()
            self.wfile.write(body.encode())

        def do_POST(self):
            data = self.rfile.read(int(self.headers["Content-Length"]))
            received.append((self.headers.get("User-Agent"), data))
            self.send_response(303)
            self.send_header("Location", "/confirmation")
            self.end_headers()

    srv = ThreadingHTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{srv.server_port}", received
    srv.shutdown()


def _run(url, tmp_path):
    cv = tmp_path / "cv.pdf"
    cv.write_bytes(b"%PDF-1.4 test")
    try:
        return fill_and_submit(url, provider="greenhouse", snapshot=SNAP, answers={}, resume_path=cv, timeout_ms=10000)
    except Exception as exc:  # chromium not installed
        # CI installs Chromium, so a missing browser there is a failure, not a skip.
        if "Executable doesn't exist" in str(exc) and not os.getenv("CI"):
            pytest.skip("chromium not installed")
        raise


def test_submits_and_confirms_on_employer_success_page(server, tmp_path):
    base, received = server
    res = _run(base + "/ok", tmp_path)
    assert res.ok and res.confirmation == "accepted", res.as_dict()
    ua, body = received[-1]
    assert "HireAsianApplyBot" in ua
    assert b"Mei" in body and b"mei@example.com" in body and b"%PDF-1.4 test" in body


def test_captcha_hands_off_without_submitting(server, tmp_path):
    base, received = server
    before = len(received)
    res = _run(base + "/captcha", tmp_path)
    assert (res.ok, res.error_class, res.detail) == (False, "needs_human", "captcha")
    assert len(received) == before


def test_unknown_required_field_hands_off(server, tmp_path):
    base, received = server
    before = len(received)
    res = _run(base + "/unknown", tmp_path)
    assert res.error_class == "needs_human" and "visa" in " ".join(res.evidence["unresolved"]).lower()
    assert len(received) == before


def test_value_for_uses_only_candidate_data():
    assert value_for("First Name *", SNAP, {}) == "Mei"
    assert value_for("Full name", SNAP, {}) == "Mei Tan"
    assert value_for("Why do you want to join us?", SNAP, {}) is None
    assert value_for("Why do you want to join us?", SNAP, {"why do you want to join us": "Mission"}) == "Mission"

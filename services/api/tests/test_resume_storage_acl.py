"""Resume upload path ACL — no traversal, ownership prefix required."""

from __future__ import annotations

import os
from pathlib import Path
from uuid import uuid4

import pytest
from fastapi import HTTPException

os.environ.setdefault("TYPESENSE_ENABLED", "0")
os.environ.setdefault("HIREASIAN_DISABLE_RATE_LIMIT", "1")

from app.api.v1 import resumes as resumes_mod


def test_sanitize_strips_path_components():
    assert resumes_mod._sanitize_filename("../../etc/passwd.pdf") == "passwd.pdf"
    assert "/" not in resumes_mod._sanitize_filename("a/b/c.docx")
    assert resumes_mod._sanitize_filename("evil name!!.md").endswith(".md")


def test_assert_under_upload_root_rejects_escape(tmp_path, monkeypatch):
    root = tmp_path / "uploads"
    root.mkdir()
    monkeypatch.setattr(resumes_mod, "UPLOAD_ROOT", root.resolve())
    outside = tmp_path / "secret.txt"
    outside.write_text("nope")
    with pytest.raises(HTTPException) as ei:
        resumes_mod._assert_under_upload_root(outside)
    assert ei.value.status_code == 403


def test_assert_under_upload_root_allows_owned(tmp_path, monkeypatch):
    root = tmp_path / "uploads"
    root.mkdir()
    monkeypatch.setattr(resumes_mod, "UPLOAD_ROOT", root.resolve())
    cid = uuid4()
    f = root / f"{cid}_{uuid4().hex}_cv.pdf"
    f.write_bytes(b"%PDF")
    resolved = resumes_mod._assert_under_upload_root(f)
    assert resolved.is_file()


def test_owned_upload_dest_stays_in_root(tmp_path, monkeypatch):
    root = tmp_path / "uploads"
    monkeypatch.setattr(resumes_mod, "UPLOAD_ROOT", root.resolve())
    cid = uuid4()
    dest = resumes_mod._owned_upload_dest(cid, "../escape.pdf")
    assert dest.parent == root.resolve()
    assert dest.name.startswith(f"{cid}_")
    assert dest.name.endswith(".pdf")

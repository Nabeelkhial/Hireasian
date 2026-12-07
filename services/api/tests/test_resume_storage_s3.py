import io
import uuid

import pytest
from fastapi import HTTPException

from app.api.v1 import resumes as r


class FakeS3:
    def __init__(self):
        self.objects = {}

    def put_object(self, Bucket, Key, Body, **_):
        self.objects[(Bucket, Key)] = Body

    def get_object(self, Bucket, Key):
        return {"Body": io.BytesIO(self.objects[(Bucket, Key)])}

    def delete_object(self, Bucket, Key):
        self.objects.pop((Bucket, Key), None)


def test_s3_round_trip_and_ownership(monkeypatch):
    fake = FakeS3()
    monkeypatch.setenv("HIREASIAN_RESUME_BUCKET", "cvs")
    monkeypatch.setattr(r, "_s3", lambda: fake)
    me, other = uuid.uuid4(), uuid.uuid4()

    ref = r.store_resume_file(me, "../../My CV.pdf", b"%PDF")
    assert ref.startswith(f"s3://cvs/resumes/{me}/") and ref.endswith("_My_CV.pdf")
    assert r.load_resume_file(me, ref) == b"%PDF"
    with pytest.raises(HTTPException) as exc:
        r.load_resume_file(other, ref)  # someone else's ref
    assert exc.value.status_code == 403

    r.delete_resume_file(me, ref)
    assert fake.objects == {}


def test_local_disk_when_no_bucket(tmp_path, monkeypatch):
    monkeypatch.delenv("HIREASIAN_RESUME_BUCKET", raising=False)
    monkeypatch.setattr(r, "UPLOAD_ROOT", tmp_path.resolve())
    me = uuid.uuid4()
    ref = r.store_resume_file(me, "cv.docx", b"doc")
    assert r.load_resume_file(me, ref) == b"doc"
    r.delete_resume_file(me, ref)
    assert not list(tmp_path.iterdir())

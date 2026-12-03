import uuid
from dataclasses import dataclass

from hireasian_ingestion.adapters.base import BoardRef
from hireasian_ingestion.normalize import NormalizedJob, content_hash_for
from hireasian_ingestion.sync import BoardSyncResult, sync_all_active


@dataclass
class FakeBoard:
    id: uuid.UUID
    provider: str
    board_identifier: str
    company_name: str
    careers_page: str | None = None
    consecutive_failures: int = 0
    last_sync_error: str | None = None


def test_sync_all_continues_after_provider_failure(monkeypatch):
    good = FakeBoard(uuid.uuid4(), "greenhouse", "good", "Good Co")
    bad = FakeBoard(uuid.uuid4(), "lever", "bad", "Bad Co")

    def fake_list(session, *, provider=None):
        return [good, bad]

    def fake_sync(session, board, *, expire_missing=True, miss_threshold=3):
        if board.provider == "lever":
            return BoardSyncResult(
                board_id=board.id,
                provider=board.provider,
                company_name=board.company_name,
                ok=False,
                error="429 rate limited",
            )
        digest = content_hash_for(
            title="Eng",
            company_name=board.company_name,
            location=None,
            apply_url="https://example.com/1",
            description_text=None,
        )
        job = NormalizedJob(
            source="greenhouse",
            external_id="1",
            title="Eng",
            company_name=board.company_name,
            location=None,
            apply_url="https://example.com/1",
            description_text=None,
            is_active=True,
            content_hash=digest,
            raw={},
        )
        assert isinstance(job, NormalizedJob)
        return BoardSyncResult(
            board_id=board.id,
            provider=board.provider,
            company_name=board.company_name,
            ok=True,
            jobs_fetched=1,
        )

    monkeypatch.setattr("hireasian_ingestion.sync.list_active_boards", fake_list)
    monkeypatch.setattr("hireasian_ingestion.sync.sync_board", fake_sync)

    run = sync_all_active(session=None, persist_metrics=False)  # type: ignore[arg-type]
    assert run.boards_attempted == 2
    assert run.boards_succeeded == 1
    assert run.boards_failed == 1


def test_get_adapter_native_providers():
    from hireasian_ingestion.adapters import get_adapter

    for provider in ("greenhouse", "lever", "ashby", "smartrecruiters", "remoteok"):
        adapter = get_adapter(provider)
        assert adapter.provider == provider
        assert hasattr(adapter, "fetch_normalized")


def test_board_ref_shape():
    ref = BoardRef(provider="lever", board_identifier="acme", company_name="Acme")
    assert ref.careers_page is None

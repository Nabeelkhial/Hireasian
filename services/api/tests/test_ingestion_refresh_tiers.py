from datetime import datetime, timezone

from app.models.company_board import CompanyBoard
from app.modules.ingestion.scheduler import refresh_interval, schedule_next


def test_refresh_tiers_follow_last_sync():
    assert refresh_interval(changed=True, jobs_fetched=5) == 900
    assert refresh_interval(changed=False, jobs_fetched=5) == 3600
    assert refresh_interval(changed=False, jobs_fetched=0) == 21600


def test_schedule_next_moves_board_between_tiers():
    board = CompanyBoard(company_name="A", provider="greenhouse", board_identifier="a", sync_interval_seconds=3600)
    schedule_next(board, ok=True, changed=True, jobs_fetched=3)
    assert board.sync_interval_seconds == 900
    delta = (board.next_sync_at - datetime.now(timezone.utc)).total_seconds()
    assert 800 <= delta <= 1000  # 15 min +/- 10% jitter

    schedule_next(board, ok=True, changed=False, jobs_fetched=0)
    assert board.sync_interval_seconds == 21600

from app.api.v1.admin_ops import outcome_summary


def test_outcome_summary_rates_exclude_in_flight():
    s = outcome_summary([("greenhouse", "applied", 1), ("greenhouse", "requires_human", 3),
                         ("lever", "queued", 2), ("hireasian", "applied", 4)])
    assert s["by_source"]["greenhouse"]["sent_rate"] == 0.25
    assert s["by_source"]["lever"]["sent_rate"] is None
    assert s["total"] == {"sent": 5, "handed_off": 3, "in_flight": 2, "other": 0, "sent_rate": 0.625}

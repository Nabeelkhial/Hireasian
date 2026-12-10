from app.api.v1.admin_ops import outcome_summary


def test_outcome_summary_rates_exclude_in_flight():
    s = outcome_summary([("greenhouse", "applied", 1), ("greenhouse", "requires_human", 3),
                         ("lever", "queued", 2), ("hireasian", "applied", 4)])
    assert s["by_source"]["greenhouse"]["sent_rate"] == 0.25
    assert s["by_source"]["lever"]["sent_rate"] is None
    assert s["total"] == {"sent": 5, "handed_off": 3, "in_flight": 2, "other": 0, "sent_rate": 0.625}


def test_low_sent_rate_alert_needs_enough_finished_attempts():
    from app.api.v1.admin_ops import low_sent_rate_alerts, outcome_summary

    s = outcome_summary([("lever", "applied", 1), ("lever", "requires_human", 9), ("ashby", "applied", 1), ("ashby", "requires_human", 3), ("gh", "applied", 8), ("gh", "requires_human", 4)])
    assert low_sent_rate_alerts(s) == [{"source": "lever", "sent_rate": 0.1, "finished": 10}]

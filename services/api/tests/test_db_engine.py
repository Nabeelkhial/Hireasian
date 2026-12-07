from app.db import make_engine


def test_engine_is_reused_per_url():
    # Regression: a new engine (and connection pool) per request exhausted Postgres connections.
    a = "sqlite+pysqlite:///./engine-reuse-a.db"
    b = "sqlite+pysqlite:///./engine-reuse-b.db"
    assert make_engine(a) is make_engine(a)
    assert make_engine(a) is not make_engine(b)

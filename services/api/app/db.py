from __future__ import annotations

import os
from collections.abc import Generator
from functools import lru_cache

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

DEFAULT_DATABASE_URL = "postgresql+psycopg://hireasian:hireasian@localhost:5432/hireasian"


def get_database_url() -> str:
    return os.getenv("DATABASE_URL", DEFAULT_DATABASE_URL)


def make_engine(url: str | None = None):
    return _engine_for(url or get_database_url())


# ponytail: one pooled engine per URL per process; put PgBouncer in front once API replicas
# x pool size (default 5 + 10 overflow) approaches Postgres max_connections.
@lru_cache(maxsize=None)
def _engine_for(url: str):
    return create_engine(url, pool_pre_ping=True)


SessionLocal = sessionmaker(autoflush=False, autocommit=False, class_=Session)


def get_session() -> Generator[Session, None, None]:
    session = SessionLocal(bind=make_engine())
    try:
        yield session
    finally:
        session.close()

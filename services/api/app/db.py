from __future__ import annotations

import os
from collections.abc import Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

DEFAULT_DATABASE_URL = "postgresql+psycopg://hireasian:hireasian@localhost:5432/hireasian"


def get_database_url() -> str:
    return os.getenv("DATABASE_URL", DEFAULT_DATABASE_URL)


def make_engine(url: str | None = None):
    return create_engine(url or get_database_url(), pool_pre_ping=True)


SessionLocal = sessionmaker(autoflush=False, autocommit=False, class_=Session)


def get_session() -> Generator[Session, None, None]:
    session = SessionLocal(bind=make_engine())
    try:
        yield session
    finally:
        session.close()

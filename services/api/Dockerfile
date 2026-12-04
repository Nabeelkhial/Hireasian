FROM ghcr.io/astral-sh/uv:0.6.14-python3.12-bookworm-slim

WORKDIR /app

# hireasian_ingestion is COPY'd to /app/hireasian_ingestion; app.bootstrap_path
# also resolves the monorepo sibling for non-Docker runs — no manual PYTHONPATH needed.
ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    PYTHONUNBUFFERED=1 \
    PATH="/app/.venv/bin:$PATH" \
    PYTHONPATH="/app"

# Build context is the monorepo root (see docker-compose).
COPY services/api/pyproject.toml services/api/uv.lock ./
RUN uv sync --frozen --no-dev

COPY services/api/alembic.ini ./
COPY services/api/alembic ./alembic
COPY services/api/app ./app
COPY services/ingestion/hireasian_ingestion ./hireasian_ingestion
COPY services/api/docker/entrypoint.sh /entrypoint.sh
COPY services/api/docker/worker.sh /worker.sh
RUN chmod +x /entrypoint.sh /worker.sh

EXPOSE 8000
ENTRYPOINT ["/entrypoint.sh"]
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]

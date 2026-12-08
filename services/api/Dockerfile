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
# Apply worker image only: Playwright + Chromium for public-form auto-submit.
ARG WITH_BROWSER=0
# libatomic1: Playwright's bundled node needs it and the slim base image omits it.
RUN if [ "$WITH_BROWSER" = "1" ]; then \
      apt-get update && apt-get install -y --no-install-recommends libatomic1 && rm -rf /var/lib/apt/lists/* \
      && uv sync --frozen --no-dev --extra browser && playwright install --with-deps chromium; \
    fi

COPY services/api/alembic.ini ./
COPY services/api/alembic ./alembic
COPY services/api/app ./app
COPY services/ingestion/hireasian_ingestion ./hireasian_ingestion
# Employer registry (CC BY 4.0, LICENSE alongside) — the collector seeds boards from it.
COPY services/ingestion/data ./data
COPY services/api/docker/entrypoint.sh /entrypoint.sh
COPY services/api/docker/worker.sh /worker.sh
RUN chmod +x /entrypoint.sh /worker.sh

EXPOSE 8000
ENTRYPOINT ["/entrypoint.sh"]
# uvicorn reads WEB_CONCURRENCY as its worker count. Limits live in Redis, so workers share them.
ENV WEB_CONCURRENCY=4
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]

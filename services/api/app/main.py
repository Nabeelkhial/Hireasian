from fastapi import FastAPI

from app.api.v1 import health, jobs, swipes

app = FastAPI(title="HireAsian API", version="0.1.0")
app.include_router(health.router, prefix="/api/v1")
app.include_router(jobs.router, prefix="/api/v1")
app.include_router(swipes.router, prefix="/api/v1")

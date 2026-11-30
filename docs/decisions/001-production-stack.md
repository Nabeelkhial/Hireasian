# ADR 001 — Production technology standard

**Status:** Accepted (partner-supplied master blueprint, 2026-12-01)  
**Context:** Avoid weekly stack churn; HireAsian needs one approved register.

## Decision

Use the Final stack register from the Master Engineering Blueprint:

- Mobile: Expo / React Native / TypeScript  
- Web: Next.js / TypeScript / Tailwind / shadcn (HireAsian tokens)  
- API: FastAPI / SQLAlchemy / Alembic  
- Data: PostgreSQL + pgvector, Redis, Typesense  
- Workflows: Temporal  
- AI: LiteLLM + provider APIs + Langfuse  
- Auth: Supabase Auth  
- Billing: RevenueCat  
- Analytics / errors: PostHog / Sentry  
- Storage: R2 or S3  
- CI/IaC: GitHub Actions, Docker, Terraform  

Avoid: K8s at launch, microservice sprawl, Kafka, OpenSearch initially, Celery alongside Temporal for the same work, multiple AI orchestration frameworks.

## Consequences

All new services must fit this register or add an ADR. UI implementation still follows `design/` (HireAsian handoff). Employer portal and agent marketplace are Phase 2/3, not launch blockers.

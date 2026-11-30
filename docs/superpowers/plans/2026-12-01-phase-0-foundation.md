# HireAsian Phase 0 Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up the HireAsian monorepo so mobile, web, and FastAPI boot against shared tokens/contracts, with design handoff in place and a health-check API.

**Architecture:** pnpm + Turborepo for JS apps/packages; uv for Python `services/api`. HireAsian UI tokens from `design/`. Auth provider is Supabase Auth (wired later); API owns Postgres via SQLAlchemy. Modular monolith — no extra microservices in Phase 0.

**Tech Stack:** Expo (RN), Next.js, FastAPI, PostgreSQL (docker-compose), Redis (compose stub), pnpm, uv, TypeScript, Pydantic

**Spec:** `docs/superpowers/specs/2026-12-01-hireasian-mvp-design.md`  
**Stack ADR:** `docs/decisions/001-production-stack.md`

## Global Constraints

- Design tokens only from `design/tokens/` — never hard-code hex for brand colors.
- Space Grotesk for display/titles/numbers; Inter for body/labels; no text below 12px.
- Do not implement `6-agent-marketplace-later` or full employer portal in Phase 0.
- Python and TypeScript keep independent lockfiles (`uv` / `pnpm`).
- Repo root is `HireAsian/`; structure matches design § Repository shape.
- Commit after each task when git is available.

## Review Focus

- Health endpoint returns structured JSON without leaking stack traces — Task 4.
- Token package exports exact hex from `design/tokens/tokens.json` (`ink` `#14171A`, `jade` `#0F7A5C`, `paper` `#F6F4EF`) — Task 2.
- Mobile and web resolve `@hireasian/tokens` without duplicate hex copies — Tasks 2–3, 5–6.
- `docker compose` brings up Postgres on `5432` and Redis on `6379` for local API — Task 1.
- Cursor design rule loads from `.cursor/rules/hireasian-design.mdc` after handoff move — Task 1.

## File map

| Path | Responsibility |
| --- | --- |
| `design/**` | Moved handoff (screenshots, dc.html, tokens, handoff.md) |
| `.cursor/rules/hireasian-design.mdc` | Always-on design rules |
| `pnpm-workspace.yaml`, `package.json`, `turbo.json` | JS monorepo |
| `packages/tokens/` | Shared color/type/space exports (TS + re-export CSS) |
| `packages/contracts/` | Shared OpenAPI-aligned TS types (HealthResponse first) |
| `apps/mobile/` | Expo Router app |
| `apps/web/` | Next.js App Router public shell |
| `services/api/` | FastAPI app + `/api/v1/health` |
| `docker-compose.yml` | Postgres + Redis |
| `README.md` | How to run local |

---

### Task 1: Repo layout, design handoff, compose, git

**Files:**
- Create: `docker-compose.yml`, `README.md`, `.gitignore`, `.cursor/rules/hireasian-design.mdc`
- Move: `hireasian-design-handoff/` → `design/`
- Test: manual path checks (no unit test harness yet)

**Interfaces:**
- Consumes: existing `hireasian-design-handoff/`
- Produces: `design/` tree; Postgres `postgres://hireasian:hireasian@localhost:5432/hireasian`; Redis `localhost:6379`

- [ ] **Step 1: Initialize git and ignore junk**

```bash
cd /Users/nabeelkhayal/HireAsian
git init
```

Write `.gitignore` covering `node_modules`, `.next`, `dist`, `.expo`, `__pycache__`, `.venv`, `services/api/.venv`, `.env`, `*.pyc`, `.turbo`, `ios/`, `android/` build artifacts.

- [ ] **Step 2: Move design handoff and install cursor rule**

```bash
mv hireasian-design-handoff design
mkdir -p .cursor/rules
mv design/.cursor/rules/hireasian-design.mdc .cursor/rules/
```

Update `design/README.md` only if paths inside it still say `design/.cursor/rules` incorrectly after move (rule now at repo root).

- [ ] **Step 3: Write `docker-compose.yml`**

Services: `postgres:16` with user/password/db `hireasian`, port `5432`; `redis:7` port `6379`. Named volumes.

- [ ] **Step 4: Verify layout**

Run: `test -f design/handoff.md && test -f .cursor/rules/hireasian-design.mdc && test -f docker-compose.yml && echo OK`  
Expected: `OK`

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore: init repo with design handoff and local compose"
```

---

### Task 2: `@hireasian/tokens` package

**Files:**
- Create: `pnpm-workspace.yaml`, `package.json`, `turbo.json`, `packages/tokens/package.json`, `packages/tokens/src/index.ts`, `packages/tokens/src/colors.ts`
- Test: `packages/tokens/src/colors.test.ts` (vitest at root or in package)

**Interfaces:**
- Consumes: `design/tokens/tokens.json`
- Produces: `export const colors: { ink: "#14171A"; paper: "#F6F4EF"; jade: "#0F7A5C"; ... }` matching JSON keys; `export const fonts`, `fontSize`, `radius`, `space`, `size`

- [ ] **Step 1: Write failing test**

```ts
import { colors } from "./colors";
import { describe, it, expect } from "vitest";

describe("colors", () => {
  it("matches design tokens", () => {
    expect(colors.ink).toBe("#14171A");
    expect(colors.jade).toBe("#0F7A5C");
    expect(colors.paper).toBe("#F6F4EF");
  });
});
```

- [ ] **Step 2: Run test — expect fail**

Run: `pnpm --filter @hireasian/tokens test` (after minimal package scaffold)  
Expected: FAIL (module missing) or equivalent

- [ ] **Step 3: Implement token exports**

Read `design/tokens/tokens.json` into TS constants (hand-synced or import JSON). Prefer `import tokens from "../../../design/tokens/tokens.json" assert { type: "json" }` or copy values into `colors.ts` with a comment `// from design/tokens/tokens.json`.

- [ ] **Step 4: Run test — expect pass**

- [ ] **Step 5: Commit**

```bash
git commit -m "feat: add @hireasian/tokens from design tokens"
```

---

### Task 3: `@hireasian/contracts` — HealthResponse

**Files:**
- Create: `packages/contracts/package.json`, `packages/contracts/src/index.ts`, `packages/contracts/src/health.ts`, `packages/contracts/src/health.test.ts`

**Interfaces:**
- Produces: `export type HealthResponse = { status: "ok"; service: "api"; version: string }`

- [ ] **Step 1: Write failing type/runtime test** asserting a fixture satisfies `HealthResponse` with `status === "ok"`.
- [ ] **Step 2: Implement type + `isHealthResponse` type guard.**
- [ ] **Step 3: Pass tests; commit** `feat: add health contract type`

---

### Task 4: FastAPI `services/api` health

**Files:**
- Create: `services/api/pyproject.toml`, `services/api/app/main.py`, `services/api/app/api/v1/health.py`, `services/api/tests/test_health.py`
- Modify: `docker-compose.yml` (optional `api` service later — not required if uvicorn local)

**Interfaces:**
- Consumes: none from JS yet
- Produces: `GET /api/v1/health` → `{"status":"ok","service":"api","version":"0.1.0"}`

- [ ] **Step 1: Write failing pytest**

```python
def test_health(client):
    r = client.get("/api/v1/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok", "service": "api", "version": "0.1.0"}
```

- [ ] **Step 2: Run — expect fail**

Run: `cd services/api && uv run pytest tests/test_health.py -v`  
Expected: FAIL

- [ ] **Step 3: Implement FastAPI app with router prefix `/api/v1`**

Deps: `fastapi`, `uvicorn`, `pydantic`, `httpx`, `pytest`. Use `uv init` / `uv add`.

- [ ] **Step 4: Pass pytest; commit** `feat(api): add /api/v1/health`

---

### Task 5: Expo `apps/mobile` boots with jade brand screen

**Files:**
- Create: `apps/mobile/` via `pnpm create expo-app` (Expo Router template, TS)
- Modify: home screen to show wordmark "HireAsian" using tokens `colors.jade` / `colors.paper` / `colors.ink`

**Interfaces:**
- Consumes: `@hireasian/tokens` colors
- Produces: Expo app starts; first screen shows HireAsian on paper background

- [ ] **Step 1: Scaffold Expo Router app named `mobile` under `apps/`.**
- [ ] **Step 2: Depend on `workspace:*` `@hireasian/tokens`.**
- [ ] **Step 3: Replace index UI with brand screen (Space Grotesk via `@expo-google-fonts/space-grotesk` + Inter).**
- [ ] **Step 4: Verify** `pnpm --filter mobile exec tsc --noEmit` or `npx expo export --platform web` smoke if device unavailable.
- [ ] **Step 5: Commit** `feat(mobile): scaffold Expo with HireAsian brand screen`

---

### Task 6: Next.js `apps/web` public shell

**Files:**
- Create: `apps/web/` (App Router)
- Modify: `app/page.tsx` landing stub matching PubLanding intent lightly (brand + one CTA), using CSS variables from `design/tokens/tokens.css` or `@hireasian/tokens`

**Interfaces:**
- Consumes: tokens
- Produces: `pnpm --filter web dev` serves `/` with HireAsian wordmark

- [ ] **Step 1: Scaffold Next.js TS App Router in `apps/web`.**
- [ ] **Step 2: Wire tokens CSS variables into `app/globals.css`.**
- [ ] **Step 3: Landing stub — brand first, one headline, one CTA (no purple theme; use paper/jade/ink).**
- [ ] **Step 4: `pnpm --filter web build` passes.**
- [ ] **Step 5: Commit** `feat(web): scaffold Next public shell`

---

### Task 7: Root README + workspace scripts

**Files:**
- Modify: root `package.json` scripts (`dev:web`, `dev:mobile`, `test`, `lint` stubs)
- Create/update: `README.md` with run instructions for compose, api, web, mobile

- [ ] **Step 1: Document commands in README.**
- [ ] **Step 2: Add root scripts that turbo-filter appropriately.**
- [ ] **Step 3: Commit** `docs: local development README for Phase 0`

---

## Later plans (not this document)

- Phase 1: ingestion + job schema  
- Phase 2–3: onboarding + Discover  
- Phase 4–6: AI, apply agent, paywall  
- Phase 7: QA/launch  
- Phase 8: employer + agents  

## Self-review notes

- Spec Phase 0 covered by Tasks 1–7.  
- Employer/AI/ingestion intentionally deferred.  
- Review Focus items pinned to Tasks 1, 2, 4.

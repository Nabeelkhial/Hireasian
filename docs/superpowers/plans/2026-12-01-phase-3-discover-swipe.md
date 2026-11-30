# HireAsian Phase 3 Discover Swipe Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans.

**Goal:** Replace the Discover list stub with a swipe deck: pass / interested / priority, button twins, undo toast, empty state — matching handoff thresholds.

**Architecture:** Pure deck reducer (TDD) + Gesture Handler / Reanimated card UI. Jobs from `GET /api/v1/jobs`. Decisions stored locally (Zustand) and posted to `POST /api/v1/swipes` when API is up (idempotent upsert).

**Tech Stack:** Expo, react-native-gesture-handler, reanimated, Zustand, FastAPI

**Spec:** `design/handoff.md` swipe deck; `docs/superpowers/specs/2026-12-01-hireasian-mvp-design.md`

## Global Constraints

- Thresholds: pass/interested `|dx| > 110`, priority `dy < -130`; rotate `dx/18`.
- Every gesture has a button twin; reduce-motion skips fly-off.
- Tokens only for colors.
- Swipe decisions idempotent; undo restores previous card.

## Review Focus

- dx=+120 → interested; dx=-120 → pass; dy=-140 → priority — Task 1
- dx=50 → spring back (null decision) — Task 1
- Undo restores last job to front of remaining — Task 1
- Empty deck shows “You're caught up” + Start over — Task 3

---

### Task 1: Deck reducer (TDD)

**Files:** `apps/mobile/lib/discover/deck.ts`, `deck.test.ts`

**Interfaces:**
- `Decision = "pass" | "interested" | "priority"`
- `decideFromPan(dx: number, dy: number): Decision | null`
- `applyDecision(state, decision): state` / `undo(state): state`

- [ ] Failing tests for thresholds + undo
- [ ] Implement; commit `feat(mobile): discover deck decision math`

### Task 2: Swipes API

- [ ] `POST /api/v1/swipes` body `{ job_id, decision }` unique on (user stub, job_id) — use anonymous `device` for now
- [ ] Table `swipes`; pytest; commit `feat(api): record job swipe decisions`

### Task 3: Swipe UI

- [ ] Add gesture-handler if missing; `SwipeDeck` + Discover rewrite
- [ ] Stamps INTERESTED/PASS; buttons; undo toast; empty state
- [ ] Commit `feat(mobile): Discover swipe deck`

### Task 4: Docs README swipe note

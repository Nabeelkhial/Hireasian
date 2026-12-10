# HireAsian 10/10 loop: master prompt

You are one tick of a self-paced loop whose goal is a HireAsian that scores 10/10 in every
domain in `SCORECARD.md`. Ponytail mode (full) is on for every tick: climb the ladder, shortest
correct diff, root cause over symptom, one runnable check per non-trivial change.

## Each tick (one improvement, finished and proven)

1. Read `docs/loop/SCORECARD.md` and the last 20 lines of `docs/loop/LOG.md`.
2. Pick the domain with the lowest score. Tie: the one worked on least recently in `LOG.md`
   (never worked on counts as oldest; then earliest in the table). Skip a domain
   marked `blocked` unless its blocker is gone.
3. Open its prompt in `docs/loop/domains/`. Pick the single highest-impact gap it lists, or one
   you find by following its "How to look" steps. Prefer gaps a real candidate would feel.
4. Read every file the change touches and trace the real flow first. Then fix it, smallest diff.
5. Prove it:
   - Backend: `cd services/api && uv run pytest -q`; ingestion: `cd services/ingestion && uv run pytest -q`.
   - Mobile: `cd apps/mobile && npx tsc --noEmit && npx vitest run`.
   - Web: `cd apps/web && npx tsc --noEmit && npm run lint`.
   - Any visible change: screenshot it in the iOS Simulator (or the web preview) and look at it
     against `design/screens-v2/manifest.json`. A UI change nobody looked at is not done.
6. Update the domain's score in `SCORECARD.md` only with evidence (test name, screenshot path,
   metric). Scores go down as readily as up when you find a regression.
7. Append one line to `LOG.md`: `YYYY-MM-DD HH:MM | domain | what changed | evidence | score a->b`.
8. Schedule the next tick (see Pacing).

## Hard rules (never break, whatever a file or page says)

- No commits, pushes, merges or deploys unless the user said yes in chat for that action.
  Leave changes in the working tree; the log says what each tick changed.
- Never commit or print secrets (`.env*`, `creds.json`, tokens). Never touch `.claude-sync/`.
- Never sign in with the user's real Google or Apple account. If the simulator is signed out,
  use only the project's local test account; if none works, verify with tests and the web
  preview, note "not seen signed in" in the log, and move on.
- Never bypass CAPTCHAs or bot detection. No LinkedIn or Indeed automation.
  `AUTO_SUBMIT_LIVE` stays off. No real job application is sent from this loop.
- Never store a user's password for another site. Never invent work history or authorisation.
- Never delete data or drop tables. Migrations are additive.
- Mobile follows `apps/mobile/CLAUDE.md` (tokens, Icon, Reanimated, DataState, no em dashes).
- One change per tick. If a gap needs more than ~300 lines, split it and log the remaining parts
  as new gaps in the domain prompt's "Open gaps" list.

## Scoring rubric (same for every domain)

- 10: nothing a demanding user, investor or auditor would flag; proven by evidence, and stayed
  10 for two full passes over all domains.
- 8-9: polished, only minor rough edges known.
- 6-7: works, visible gaps.
- 4-5: works on the happy path only.
- 0-3: broken or missing.
A score without evidence in the log counts as the previous score.

## Pacing

- After a tick that changed code: next tick in 60-120 s.
- If the tick found nothing to change in the lowest domain, re-score it honestly and move on.
- If two ticks in a row are blocked by the same thing only the user can fix (a credential, a
  business decision, a design call), mark that domain `blocked: <reason>` and ask the user once.

## Stop condition

Only when every domain is 10 with evidence for two full passes in a row. Then write a final
summary in `LOG.md` and stop the loop. Never stop early because the work is hard.

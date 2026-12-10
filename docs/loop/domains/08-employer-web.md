# 08 Employer web app (apps/web, Next.js)

10/10 means an employer can post a job, see ranked candidates with honest fit explanations, and
move them through stages, fast, on desktop and mobile web.

## What 10 looks like
- Post-a-job flow under 3 minutes; jobs appear to candidates immediately.
- Applicant workspace: ranking, filters, stage moves, notes; all states handled.
- Lighthouse 90+ on performance and accessibility for the main pages.
- Playwright tests (`apps/web/tests`) cover the core flows and pass.

## How to look
1. Start the web app (`.claude/launch.json`) and walk post-job -> applicants -> move stage.
2. Run `npx playwright test` in `apps/web`.
3. Read `docs/EMPLOYER_*.md` for intended behaviour and compare.

## Open gaps
- 2026-12-09: tsc passes; lint has 11 react-hooks/exhaustive-deps warnings (`load` missing from deps).
- Blocked: the web dev server isn't in `.claude/launch.json` and adding it was denied; ask the user
  to allow it (or start `npx next dev` in apps/web on port 3000) before walking the flows or running Playwright.

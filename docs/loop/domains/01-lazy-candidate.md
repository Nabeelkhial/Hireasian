# 01 Lazy-candidate usability

The user is a candidate who wants a job with the least possible effort. Every tap, field and
decision they have to make is a cost. 10/10 means: upload a resume once, answer a handful of
questions once, then swipe; everything else happens for them or is one tap away.

## What 10 looks like
- First run to first good match in under 60 seconds and at most 3 screens of input.
- Resume upload fills the profile; the candidate only confirms, never retypes.
- Screening answers asked once, reused everywhere (assisted fill, autonomous apply).
- A handed-off job opens with the form already filled; the candidate solves the CAPTCHA and submits.
- Today tab tells them the one next thing to do. No dead ends, no "go to settings to fix X" without a button.
- Sensible defaults everywhere (remote/country from resume, daily limit, notifications).

## How to look
1. In the simulator, start from a fresh install (or signed-out state) and go to the first match. Count
   taps, typed characters and screens. Log the counts; reduce one each tick.
2. Walk: upload resume -> Discover -> swipe right -> Applied -> finish a handed-off job. Note every
   moment of "what do I do now?".
3. grep for screens that ask for data the API already has (`apps/mobile/app/**`, `/auth/me`, resume parse output).

## Open gaps
- Swipe right on a non-eligible job only saves it; the candidate gets no suggestion of a similar eligible job.
  Step 1 done 2026-12-09: /jobs/{id}/related drops roles closed to the candidate's work country and,
  for a job closed to them, searches their countries + remote (test_jobs_search_filters.py).
  Step 2 done 2026-12-09: job detail "Similar opportunities" now lists up to 3 of those roles
  (it was only a link to Discover; the app never called /related). Not seen signed in.
  Step 3 done 2026-12-09: that toast now has "See similar", opening the job page whose Similar list
  holds roles open to them. Gap closed in code; not seen signed in.
- Done 2026-12-09: consent screen asks "Country you can work from" (prefilled from profile, saved to
  profile.country_code). Before this no screen set it, so every country-limited job was handed off.
  Not yet seen signed in.
- Done 2026-12-09: /auth/me returns suggested_country_code (from resume location or signup country);
  consent prefills it for confirmation (tests/test_suggest_country.py). Not yet seen signed in.
- Done 2026-12-09: filter sheet opens with "From your resume" one-tap chips (Remote, In <country>,
  My top skills) from /auth/me; tap again to clear (filterQuery.test.ts). Not seen signed in.
  Title preset skipped: profile has no target title yet.
- No "apply to all good matches" batch action for autonomous mode. Found 2026-12-09: campaigns (model,
  API, screen) store a name/filters/limits but nothing ever reads them to queue jobs; the screen only
  sets a name. Copy said "Nothing is submitted until consent and limits allow it" (implies it will):
  now says they're labels and auto-apply runs on right-swipes. Needs the user's call: build a campaign
  runner (top matches through the same policy, under daily_limit, consent required) or remove campaigns.

## Don't
- Don't remove consent steps or safety checks to save taps. Fewer taps, same honesty.

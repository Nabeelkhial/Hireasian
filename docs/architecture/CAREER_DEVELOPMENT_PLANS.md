# Career Development Plans

Candidate-owned plans stored in `career_development_plans`.

## Fields

- Selected `pathway_id`
- Horizon: `short` (0–3m) · `medium` (3–12m) · `long` (1–3y) — planning only
- `body`: goals, milestones, activities, evidence, baseline
- Append-only `revision_history`

## Candidate controls

Create, edit, change pathway/goal, add milestones, mark complete/archive.

## Safety

- Never mutates `resume_facts` or master resume
- Candidate-scoped IDOR protection
- Not visible to employers in Step 7

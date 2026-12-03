# Job requirement extraction (`req-extract-1.0.0`)

Deterministic extraction of requirements from HireAsian canonical job data.

## Principle

Do **not** convert every keyword in a job description into a requirement.

Prefer structured employer fields. Use description text only inside labelled sections.

## Sources (priority order)

1. **`job.skills`** → mandatory skill requirements (`origin: explicit_employer_list`)
2. **`job.preferred_skills`** → preferred skill requirements
3. **`job.qualifications`** → education / certification / experience / qualification strings; taxonomy skills mentioned inside also extracted
4. **`job.responsibilities`** → `priority: responsibility` (never treated as mandatory skills)
5. **Structured constraints** → `workplace_type`, `location`, `eligible_countries` (explicit only; never invent work-auth from nationality)
6. **`description_text` sections** → headers matching Requirements / Must have / Preferred / Nice to have / Responsibilities / Qualifications

## Section scanning

Inside recognised sections only:

- Taxonomy / alias hits with token boundaries (reuse RI normaliser concepts)
- Years-of-experience phrases
- Education phrases

Outside sections: **no** mandatory skill invention from casual keywords (e.g. “culture”, company narrative).

## Requirement record

Each requirement includes:

- `requirement_id` (stable hash)
- `kind` (`skill` | `experience` | `education` | `certification` | `responsibility` | `location` | `work_arrangement` | `eligibility` | …)
- `priority` (`mandatory` | `preferred` | `responsibility`)
- `origin` (`explicit_employer_list` | `explicit_section` | `responsibility`)
- `original_text` / spans when from description
- Optional `skill_id` when taxonomy-mapped

## Limitations

- Ingested ATS jobs often lack structured preferred/qualification lists — extraction quality depends on JD section labelling.
- Unmapped free-text skill strings remain requirements without `skill_id` (ambiguous mapping downstream).
- Inferred mandatory requirements without explicit evidence are forbidden.

## Versioning

`REQUIREMENT_EXTRACTION_VERSION = req-extract-1.0.0`  
Job description fingerprint hashes description + structured inputs for stale snapshot detection.

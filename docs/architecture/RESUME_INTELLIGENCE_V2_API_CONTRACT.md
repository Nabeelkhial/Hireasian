# Resume Intelligence V2 — Future API Contract

**Status:** STEP 2 design only — **do not implement endpoints in this phase.**

**Preserve today:**

| Existing | Behaviour |
| --- | --- |
| `POST /api/v1/resumes` | Upload + parse → draft facts |
| `PUT /api/v1/resumes/facts` | Candidate confirm/edit facts → ready gate |
| `GET/DELETE /api/v1/resumes/me` | Master resume + delete |
| `GET /api/v1/me/intelligence` | `intel-1.0` completeness snapshot |
| `GET /api/v1/me/resume-intelligence` | Gap analysis (+ optional LLM enrich) |
| `GET /api/v1/jobs/{job_id}/match` | **`match-1.0`** + skill gap |

V2 APIs are **additive**. Deprecate nothing without a migration plan.

---

## 1. Design principles

1. Candidate Bearer auth; ownership = `get_current_candidate`.  
2. Read-only analysis endpoints never mutate facts.  
3. Writes that change facts go through confirmation (reuse `PUT /resumes/facts` or thin wrappers).  
4. All score responses include `algorithm_version`, `taxonomy_pack_version`, `facts_hash`, `insufficient_evidence`.  
5. `PROTECTED_KEYS` never appear in scoring inputs or employer-facing payloads.  
6. Completeness (`intel-1.0`) remains a **separate** field — never labelled “Resume Quality”.

---

## 2. Proposed endpoints (future)

### 2.1 Resume analysis (overview)

```
GET /api/v1/me/resume-intelligence/v2
```

**Auth:** candidate · **Mutates:** no  

**Response sketch:**

```json
{
  "data": {
    "snapshot_id": "…",
    "analyzed_at": "ISO-8601",
    "versions": {
      "parser": "parser-2.x",
      "taxonomy_pack": "tax-esco-1.2.1+onet-31.0+ha-…",
      "evidence": "evidence-2.x",
      "rq": "rq-2.x",
      "ar": "ar-2.x"
    },
    "facts_hash": "sha256:…",
    "parsing_confidence": 0.0,
    "resume_quality": {
      "score": null,
      "insufficient_evidence": true,
      "categories": [],
      "explanations": []
    },
    "completeness_intel_1_0": 45,
    "strengths": [],
    "improvements_summary": [],
    "attribution": {
      "esco": "This service uses the ESCO classification of the European Commission.",
      "onet": null
    }
  }
}
```

**Compatibility:** Keep `GET /me/resume-intelligence` as v1; mobile can migrate gradually.

---

### 2.2 Evidence-backed skills

```
GET /api/v1/me/resume-intelligence/v2/skills
```

**Mutates:** no  

Returns skills grouped: `demonstrated` | `claimed` | `transferable` | `unsupported_for_context` with evidence snippets, classifications, confidences (not proficiency).

```
POST /api/v1/me/resume-intelligence/v2/skills/{skill_id}/review
{ "decision": "confirm" | "reject" | "remap", "note": "…" }
```

**Mutates:** evidence confirmation state only — **not** raw fact text unless followed by facts PUT.

---

### 2.3 Resume quality breakdown

```
GET /api/v1/me/resume-intelligence/v2/quality
```

Category scores, max, explanation, evidence refs, missing info, recommendations.  
If insufficient document signal → `score: null` + reasons (never fake 0/100).

---

### 2.4 Job-specific analysis (side channel)

```
GET /api/v1/jobs/{job_id}/resume-analysis/v2
```

**Mutates:** no  

Returns **RJ-2.x** explanation (required vs preferred, evidence, transferable, readiness overlap).  

**Also return** embedded or linked `match_1_0` block by calling existing explainer — labelled distinctly:

```json
{
  "job_analysis_version": "rj-2.x",
  "match_1_0": { "algorithm_version": "match-1.0", "overall_score": 58, "data_limitations": ["…"] },
  "resume_job_analysis": { "overall_score": null, "dimensions": [], "…": "…" }
}
```

**Do not** change `GET /jobs/{id}/match` semantics in V2 launch.

**Known defect to document in responses when relevant:** missing salary must appear under `data_limitations`; future RJ should not imply salary compatibility.

---

### 2.5 Application readiness

```
GET /api/v1/me/application-readiness?job_id=optional
```

States: `ready` | `needs_attention` | `blocked` | `unknown` + reason codes (resume readable, fields, consent, work auth **explicit**, docs).  
Separate from quality and match.

---

### 2.6 Career potential

```
GET /api/v1/me/career-potential/v2
```

Adjacent occupations with supporting/missing skills, confidence, limitations. No employability promises.

---

### 2.7 Recommendations

```
GET /api/v1/me/resume-intelligence/v2/recommendations
POST /api/v1/me/resume-intelligence/v2/recommendations/{id}/decision
{ "decision": "accept" | "edit" | "reject", "edited_text": null }
```

- `reject` / `edit` recorded on recommendation.  
- `accept` that changes resume content ⇒ applies only via existing facts/document APIs after validation (no invented metrics).

---

### 2.8 Analysis history

```
GET /api/v1/me/resume-intelligence/v2/snapshots
GET /api/v1/me/resume-intelligence/v2/snapshots/{id}
```

Read-only reproducibility metadata + outputs.

---

### 2.9 Trigger recompute

```
POST /api/v1/me/resume-intelligence/v2/analyze
{ "job_id": null }
```

Idempotent on `(facts_hash, version_bundle)`. No paid AI by default.

---

## 3. Read-only vs approval matrix

| Operation | Class |
| --- | --- |
| GET analysis / skills / quality / career / snapshots | Read-only |
| POST analyze (recompute) | Read-only w.r.t. facts (writes snapshot) |
| Skill evidence confirm/reject | Candidate approval (evidence layer) |
| Recommendation accept that rewrites bullet | **Requires** fact/document write path |
| PUT `/resumes/facts` | Existing approval (unchanged) |
| DELETE resume | Existing (cascades snapshots/evidence) |

---

## 4. Mobile integration path (no code this step)

Current: `app/resume/index|review|builder|preview` — **not** wired to `/me/resume-intelligence`.

**Proposed UX wiring (future):**

1. After fact confirm success on `review.tsx`, navigate to **Resume Insights** screen calling `.../v2`.  
2. `index.tsx` shows last RQ score / insufficient state + “View insights”.  
3. Job detail already has fit; add “Resume vs this job” → `.../resume-analysis/v2`.  
4. Keep upload/review/builder flows intact; insights are additive tabs/sections.  
5. Loading / empty / error / retry per design system; no dead buttons; no fake progress.

---

## 5. Future scoring contracts (interfaces only)

### A. Resume Quality (`rq-2.x`)

- **In:** facts, document, chronology, evidence graph, achievement features.  
- **Out:** score 0–100 or null; category breakdown; explanations; missing; recommendations.  
- **Missing data:** null overall if below evidence floor — not automatic zeros for unknown sections.  
- **Not inputs:** protected attrs, prestige proxies, gaps-as-penalty.

### B. Job Match analysis (`rj-2.x`) — separate from `match-1.0`

- **In:** evidence graph + structured job criteria (required vs preferred).  
- **Out:** dimension scores; matched/missing/transferable; limitations.  
- **Salary:** missing ≠ compatible.  
- **Work auth:** unknown stays unknown; never nationality proxy.

### C. Application Readiness (`ar-2.x`)

- Checklist status machine; reasons; not a talent score.

### D. Career Potential (`cp-2.x`)

- Exploratory adjacency; labelled transferable; no promises.

**Completeness (`intel-1.0`)** remains exposed as today for preference fill — never renamed to Quality.

---

## 6. Error & privacy

- 401/403 standard.  
- 404 other candidates’ snapshots.  
- Employer routes must not gain new resume snippet access without existing share/discoverability rules.  
- Logs: no full resume bodies; no tokens.

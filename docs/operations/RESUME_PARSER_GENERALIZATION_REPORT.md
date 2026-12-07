# Resume Parser Generalization Report

**Sprint:** Candidate Quality Sprint 2  
**Date:** 2026-12-03  
**Scope:** Multi-format corpus — not Nabeel-only optimization  
**Harness:** `scripts/resume_parser_generalization_eval.py`  
**Metrics:** `docs/operations/quality-sprint-2/parser_generalization_metrics.json`  
**Corpus:** `services/api/tests/fixtures/resume_parse/generalization/`

---

## Corpus (11 cases)

| ID | Format / persona |
| --- | --- |
| `01_graduate_sofia` | Graduate markdown (Sofía) |
| `02_senior_mei_lin` | Senior PM markdown (Mei-Lin) |
| `03_technical_arjun` | Backend engineer markdown (Arjun) |
| `04_designer_yuki` | Designer markdown (Yuki) |
| `05_marketing_aisha` | Growth marketing markdown (Aisha) |
| `06_dense_tpm_pdf_layout` | ALL-CAPS / glyph-less PDF extract (anonymized TPM) |
| `07_concurrent_roles` | Concurrent / fractional employment |
| `08_two_column_markers` | Pipe/tab two-column markers |
| `09_docx_plain_paragraphs` | DOCX-like plain paragraphs + Credentials |
| `10_missing_bullets` | Roles with zero bullets |
| `11_unusual_section_names` | Work History / About me / Credentials / Toolkit |

Gold: `generalization/gold.json` (recall snippets + fabrication bans).

---

## Macro results (pass rate 11/11)

| Metric | Macro average |
| --- | --- |
| Employment (role) recall | **1.000** |
| Employment precision proxy | **1.000** |
| Bullet recall | **1.000** |
| Bullet precision proxy | **1.000** |
| Education hit rate | **1.000** |
| Certification hit rate | **1.000** |
| Duplicate role extractionss | **0** |
| Fabricated employer cases | **0** |

Unit regression still green: `test_resume_parse_pdf_layout.py` + `test_resume_parse_markdown.py` (10 passed).

---

## Generalization fixes landed this sprint (not Nabeel-only)

In `services/api/app/services/resume_parse.py`:

- Broader section aliases: Credentials, Toolkit/Tools, About me, What I've Built, Professional Experience.
- Role-vs-achievement disambiguation: action sentences ending with `.` are bullets, not titles.
- Degree/cert soft-wrap no longer glues sibling credential lines; cert lines emit `kind=certification`.
- Chronology already ignores summary/cert/`ai_guessed` (from prior sprint) — reconfirmed on concurrent-role case (`expect_concurrent_overlap`).

---

## Known limitations (honest)

1. **Two-column PDFs** still rely on pypdf text order; we detect layout markers but do not reconstruct columns.
2. **True binary DOCX / multi-page PDF** added in Release Hardening (`generalization/binaries/` + `test_resume_parse_binaries.py`). Text case `09` remains as DOCX-like paragraph extract.
3. **Precision proxies** use substantive-length heuristics, not human span annotation.
4. **OCR / image-only PDFs** out of scope.

---

## Recommendation

Parser generalization gate: **Pass for lab / internal beta**. Expand with real `.docx` / multi-page PDF binaries before calling production-hard.
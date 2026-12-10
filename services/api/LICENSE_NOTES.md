# Dependency license decisions

## CV / PDF parsing — pypdf (BSD)

PyMuPDF (AGPL or commercial) was removed from the dependency set. OpenJobClaw uses **pypdf** for PDF text extraction and **python-docx** for DOCX. Layout-aware parsing can move to **Docling** (MIT) later without changing the `cv.parse` workflow seam.

If a commercial PyMuPDF license is purchased later, re-add it only behind the same `extract_text_from_bytes` interface.

## Cache

Prefer **Valkey** (BSD) over Redis 8 (RSALv2 / SSPL / AGPL) when introducing a cache in Phase 2.

## Employer board registry

`services/ingestion/data/career_ops_registry/` is the career-ops employer registry (CC BY 4.0, Santiago Fernández de Valderrama), plus the third-party notices that came with it. `SOURCE.md` in that folder records where it came from, the commit, and our changes. Keep `LICENSE`, `THIRD_PARTY_NOTICES.md` and `SOURCE.md` with the data. Credit is required wherever the registry is redistributed. Don't use the "career-ops" name as our product's name or brand (see their `TRADEMARK.md`).

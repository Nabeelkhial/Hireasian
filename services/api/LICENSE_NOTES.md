# Dependency license decisions

## CV / PDF parsing — pypdf (BSD)

PyMuPDF (AGPL or commercial) was removed from the dependency set. HireAsian uses **pypdf** for PDF text extraction and **python-docx** for DOCX. Layout-aware parsing can move to **Docling** (MIT) later without changing the `cv.parse` workflow seam.

If a commercial PyMuPDF license is purchased later, re-add it only behind the same `extract_text_from_bytes` interface.

## Cache

Prefer **Valkey** (BSD) over Redis 8 (RSALv2 / SSPL / AGPL) when introducing a cache in Phase 2.

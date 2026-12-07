# Binary resume fixtures

Real file bytes for parser regression (not plaintext stand-ins).

| File | Purpose |
| --- | --- |
| `12_docx_priya_ops.docx` | DOCX with Experience / Education / Certifications / Skills |
| `13_multipage_kenji_eng.pdf` | 2-page PDF; education/certs on page 2 |

Tests: `services/api/tests/test_resume_parse_binaries.py`

Regenerate (API venv):

```bash
cd services/api && uv run python ../../scripts/generate_resume_binary_fixtures.py
```

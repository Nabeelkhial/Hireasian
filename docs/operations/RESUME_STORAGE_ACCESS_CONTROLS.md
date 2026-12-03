# Resume / file storage access controls

**Date:** 2026-12-03  
**Status:** Lab review + code harden

## Model

| Item | Control |
| --- | --- |
| Storage root | `HIREASIAN_UPLOAD_DIR` (default `./uploads/resumes`) |
| Auth | All resume routes require `get_current_candidate` |
| Upload | Extension allow-list; 5 MB cap; filename sanitized; object name `{candidate_id}_{uuid}_{safe}` |
| Download original | Path must resolve under upload root **and** filename prefix must match candidate id |
| Delete | Unlink only if under root + owned prefix |
| Public URL | **None** — no static mount of the upload directory |

## Threats closed (lab)

- Path traversal via `../` in upload filename
- Arbitrary local file read via poisoned `resume_file_path` on download
- Content-Disposition oddities from raw filenames

## Residual / ops

- Disk encryption and object-store IAM are environment concerns (S3/GCS when moved off local disk)
- Virus scanning not implemented — defer for production file gateway
- Multi-replica: use shared object storage; local disk is single-node only

# Employer Permissions

## Roles

`owner` · `admin` · `recruiter` · `hiring_manager` · `readonly`

A user may hold memberships in **multiple** organizations.

## Matrix (`modules/employer/permissions.py`)

| Permission | owner | admin | recruiter | hiring_manager | readonly |
| --- | :---: | :---: | :---: | :---: | :---: |
| org.read | ✓ | ✓ | ✓ | ✓ | ✓ |
| org.update | ✓ | ✓ | | | |
| members.invite/manage | ✓ | ✓ | | | |
| jobs.read | ✓ | ✓ | ✓ | ✓ | ✓ |
| jobs.write/publish | ✓ | ✓ | ✓ | | |
| ats.read | ✓ | ✓ | ✓ | ✓ | ✓ |
| ats.write | ✓ | ✓ | ✓ | ✓ | |
| ats.reject | ✓ | ✓ | ✓ | ✓ | |
| talent.search | ✓ | ✓ | ✓ | ✓ | |
| messages.write | ✓ | ✓ | ✓ | ✓ | |
| analytics.read | ✓ | ✓ | ✓ | ✓ | ✓ |
| agents.manage | ✓ | ✓ | | | |
| audit.read | ✓ | ✓ | | | |

## Isolation

- Membership required for every org-scoped route
- Candidate JWTs (`typ=candidate`) rejected on employer routes
- Employer JWTs rejected on candidate routes
- Cross-org access → 403
- Owner membership cannot be revoked via API

## Verification

`verification_status`: unverified → pending (request) → verified (manual).  
Domain on profile is a **hint only**.

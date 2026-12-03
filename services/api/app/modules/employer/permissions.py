"""Organization RBAC — role → permission matrix."""

from __future__ import annotations

from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.employer import ORG_ROLES, EmployerUser, OrganizationMembership

# permission -> roles that have it
PERMISSIONS: dict[str, frozenset[str]] = {
    "org.read": frozenset({"owner", "admin", "recruiter", "hiring_manager", "readonly"}),
    "org.update": frozenset({"owner", "admin"}),
    "org.verify_request": frozenset({"owner", "admin"}),
    "members.invite": frozenset({"owner", "admin"}),
    "members.manage": frozenset({"owner", "admin"}),
    "jobs.read": frozenset({"owner", "admin", "recruiter", "hiring_manager", "readonly"}),
    "jobs.write": frozenset({"owner", "admin", "recruiter"}),
    "jobs.publish": frozenset({"owner", "admin", "recruiter"}),
    "ats.read": frozenset({"owner", "admin", "recruiter", "hiring_manager", "readonly"}),
    "ats.write": frozenset({"owner", "admin", "recruiter", "hiring_manager"}),
    "ats.reject": frozenset({"owner", "admin", "recruiter", "hiring_manager"}),
    "talent.search": frozenset({"owner", "admin", "recruiter", "hiring_manager"}),
    "messages.write": frozenset({"owner", "admin", "recruiter", "hiring_manager"}),
    "analytics.read": frozenset({"owner", "admin", "recruiter", "hiring_manager", "readonly"}),
    "agents.manage": frozenset({"owner", "admin"}),
    "audit.read": frozenset({"owner", "admin"}),
    "org.export": frozenset({"owner", "admin"}),
    "org.deletion_request": frozenset({"owner"}),
}


def can(role: str, permission: str) -> bool:
    allowed = PERMISSIONS.get(permission)
    if not allowed:
        return False
    return role in allowed


def require_membership(
    session: Session,
    *,
    organization_id: UUID,
    user: EmployerUser,
) -> OrganizationMembership:
    row = session.scalar(
        select(OrganizationMembership).where(
            OrganizationMembership.organization_id == organization_id,
            OrganizationMembership.employer_user_id == user.id,
            OrganizationMembership.is_active.is_(True),
        )
    )
    if row is None or row.role not in ORG_ROLES:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not a member of this organization")
    return row


def require_permission(
    session: Session,
    *,
    organization_id: UUID,
    user: EmployerUser,
    permission: str,
) -> OrganizationMembership:
    membership = require_membership(session, organization_id=organization_id, user=user)
    if not can(membership.role, permission):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Missing permission: {permission}",
        )
    return membership

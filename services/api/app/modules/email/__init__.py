"""Email delivery integrations (Resend). Never claim success without provider response."""

from app.modules.email.service import send_email, send_invitation_email, email_provider_status

__all__ = ["send_email", "send_invitation_email", "email_provider_status"]

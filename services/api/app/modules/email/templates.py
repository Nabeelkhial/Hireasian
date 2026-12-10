"""OpenJobClaw branded HTML email layouts (inline CSS for client compatibility)."""

from __future__ import annotations

import html as html_lib
def _esc(value: str) -> str:
    return html_lib.escape(value, quote=True)


def render_email(
    *,
    preheader: str,
    title: str,
    body_html: str,
    cta_label: str | None = None,
    cta_url: str | None = None,
    footer_note: str | None = None,
) -> str:
    """Single-column transactional layout matching OpenJobClaw tokens."""
    pre = _esc(preheader)
    heading = _esc(title)
    footer = _esc(
        footer_note
        or "OpenJobClaw helps candidates find work that fits — and helps employers hire with clarity."
    )
    cta_block = ""
    if cta_label and cta_url:
        cta_block = f"""
          <tr>
            <td style="padding:8px 0 28px;">
              <a href="{_esc(cta_url)}"
                 style="display:inline-block;background:#14171A;color:#F6F4EF;text-decoration:none;
                        font-family:Inter,Helvetica,Arial,sans-serif;font-size:15px;font-weight:600;
                        line-height:44px;padding:0 22px;border-radius:14px;min-height:44px;">
                {_esc(cta_label)}
              </a>
            </td>
          </tr>"""

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="color-scheme" content="light" />
  <title>{heading}</title>
</head>
<body style="margin:0;padding:0;background:#F6F4EF;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
    {pre}
  </div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0"
         style="background:#F6F4EF;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0"
               style="max-width:560px;background:#FFFFFF;border:1px solid #DCD7CC;
                      border-radius:20px;overflow:hidden;">
          <tr>
            <td style="padding:28px 28px 12px;border-bottom:1px solid #EFECE5;">
              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="width:36px;height:36px;border-radius:10px;background:#14171A;
                             text-align:center;vertical-align:middle;">
                    <span style="display:inline-block;width:8px;height:8px;border-radius:50%;
                                 background:#3FBF93;margin-top:6px;"></span>
                  </td>
                  <td style="padding-left:12px;font-family:'Space Grotesk',Inter,Helvetica,Arial,sans-serif;
                             font-size:18px;font-weight:700;letter-spacing:-0.03em;color:#14171A;">
                    OpenJobClaw
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 16px;font-family:'Space Grotesk',Inter,Helvetica,Arial,sans-serif;
                         font-size:24px;line-height:1.25;font-weight:700;letter-spacing:-0.03em;
                         color:#14171A;">
                {heading}
              </h1>
              <div style="font-family:Inter,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.55;
                          color:#5B6168;">
                {body_html}
              </div>
              {cta_block}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px 24px;background:#F6F4EF;border-top:1px solid #EFECE5;">
              <p style="margin:0;font-family:Inter,Helvetica,Arial,sans-serif;font-size:12px;
                        line-height:1.5;color:#5B6168;">
                {footer}
              </p>
              <p style="margin:10px 0 0;font-family:Inter,Helvetica,Arial,sans-serif;font-size:12px;
                        color:#5B6168;">
                © OpenJobClaw · Transactional message
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""


def invitation_html(*, organization_name: str, role: str, invite_token: str) -> tuple[str, str, str]:
    org = _esc(organization_name)
    role_e = _esc(role)
    token = _esc(invite_token)
    subject = f"Join {organization_name} on OpenJobClaw"
    body = f"""
      <p style="margin:0 0 14px;color:#14171A;">
        You were invited to join <strong style="color:#0F7A5C;">{org}</strong>
        as <strong>{role_e}</strong>.
      </p>
      <p style="margin:0 0 14px;">
        Open the OpenJobClaw employer app and accept with this invite token:
      </p>
      <p style="margin:0 0 18px;padding:14px 16px;background:#E3F1EC;border-radius:14px;
                font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
                font-size:13px;color:#0B5C45;word-break:break-all;">
        {token}
      </p>
      <p style="margin:0;">This invite expires in 14 days. If you did not expect it, you can ignore this email.</p>
    """
    html = render_email(
        preheader=f"You're invited to {organization_name} on OpenJobClaw",
        title="You're invited",
        body_html=body,
        footer_note="Invites are sent only when an organization admin adds your work email.",
    )
    text = (
        f"You were invited to join {organization_name} on OpenJobClaw as {role}.\n\n"
        f"Accept in the employer app with token: {invite_token}\n\n"
        f"Expires in 14 days."
    )
    return subject, html, text


def security_html(*, subject: str, body: str) -> tuple[str, str]:
    """Highlight trailing one-time tokens in a jade callout when present."""
    token = None
    lead = body
    marker = ": "
    if marker in body:
        left, right = body.rsplit(marker, 1)
        candidate = right.strip()
        if candidate and " " not in candidate and len(candidate) >= 12:
            lead = left + marker
            token = candidate

    lead_e = _esc(lead).replace("\n", "<br />")
    parts = [f'<p style="margin:0 0 14px;color:#14171A;">{lead_e}</p>']
    if token:
        parts.append(
            f'<p style="margin:0;padding:14px 16px;background:#E3F1EC;border-radius:14px;'
            f'font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;'
            f'font-size:13px;color:#0B5C45;word-break:break-all;">{_esc(token)}</p>'
        )
    html = render_email(
        preheader=subject,
        title=subject,
        body_html="".join(parts),
        footer_note="If you did not request this, secure your account and contact support.",
    )
    return html, body


def application_html(*, job_title: str) -> tuple[str, str, str]:
    title = _esc(job_title)
    subject = f"New application: {job_title}"
    body = f"""
      <p style="margin:0 0 14px;color:#14171A;">
        A candidate applied to <strong style="color:#0F7A5C;">{title}</strong>.
      </p>
      <p style="margin:0;">
        Review the application in your OpenJobClaw employer pipeline when you are ready.
      </p>
    """
    html = render_email(
        preheader=f"New application for {job_title}",
        title="New application",
        body_html=body,
        footer_note="You are receiving this because hiring notifications are enabled for your organization.",
    )
    text = f"A candidate applied to {job_title}. Open OpenJobClaw to review."
    return subject, html, text


def test_html(*, note: str | None = None) -> tuple[str, str, str]:
    subject = "OpenJobClaw email test"
    detail = _esc(note or "Controlled test message from the OpenJobClaw API.")
    body = f"""
      <p style="margin:0 0 14px;color:#14171A;">
        Your Resend integration is live.
      </p>
      <p style="margin:0 0 14px;">{detail}</p>
      <p style="margin:0;padding:12px 14px;background:#E3F1EC;border-radius:14px;color:#0B5C45;">
        Provider acceptance only confirms the API accepted the message — check your inbox for delivery.
      </p>
    """
    html = render_email(
        preheader="OpenJobClaw Resend test",
        title="Email test",
        body_html=body,
        footer_note="Rotate test API keys after verification. Do not use chat-pasted keys in production.",
    )
    text = (
        "OpenJobClaw email test.\n\n"
        f"{note or 'Controlled test message from the OpenJobClaw API.'}\n\n"
        "Confirm delivery in your inbox — API acceptance is not delivery."
    )
    return subject, html, text

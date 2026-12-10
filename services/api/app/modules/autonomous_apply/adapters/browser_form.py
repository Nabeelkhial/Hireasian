"""Auto-submit on public hosted application forms (Greenhouse, Lever, Ashby) with Playwright.

Rules (design §8.3, §4):
- Fills only from the candidate's snapshot, saved answers and résumé. A required field we
  can't answer stops the run and hands the job off. Nothing is invented.
- CAPTCHA, login or password walls stop the run (hand-off). Never bypassed.
- An honest user agent with a contact URL; datacenter egress only, no proxy rotation.
- "Applied" only when the employer's own success page shows. Otherwise the result is
  pending (submitted_unconfirmed) or ambiguous (never blindly retried).
- Live submission is off unless AUTO_SUBMIT_LIVE=1. Playwright is an optional install
  (`uv sync --extra browser && playwright install chromium`) for the worker image only.
"""

from __future__ import annotations

import os
import re
import tempfile
from pathlib import Path
from typing import Any, Callable

from app.modules.autonomous_apply.adapters.base import Capability, SubmitResult

USER_AGENT = os.getenv(
    "AUTO_SUBMIT_USER_AGENT",
    "Mozilla/5.0 (compatible; HireAsianApplyBot/1.0; +https://openjobclaw.org/bot; applying on behalf of a candidate)",
)
PROVIDERS = ("greenhouse", "lever", "ashby")

# Where the employer's form lives, from the job's public posting URL.
_FORM_URL = {
    "lever": lambda url: url if url.rstrip("/").endswith("/apply") else url.rstrip("/") + "/apply",
    "ashby": lambda url: url if url.rstrip("/").endswith("/application") else url.rstrip("/") + "/application",
    "greenhouse": lambda url: url,
}

# The employer's own confirmation, per hiring system (URL or page text).
SUCCESS = {
    "greenhouse": re.compile(r"/confirmation|thank you for applying|application (has been )?(submitted|received)", re.I),
    "lever": re.compile(r"/thanks\b|application submitted|thanks for applying", re.I),
    "ashby": re.compile(r"application (was )?(submitted|received)|thank you for applying|thanks for applying", re.I),
}

CAPTCHA_SELECTORS = (
    "iframe[src*='recaptcha']", "iframe[src*='hcaptcha']", "iframe[src*='challenges.cloudflare.com']",
    ".g-recaptcha", ".h-captcha", "[data-sitekey]", "#cf-challenge-running",
)
LOGIN_SELECTORS = ("input[type='password']",)

# Field label → snapshot key. Order matters: "first name" before "name".
_LABEL_MAP: tuple[tuple[re.Pattern[str], str], ...] = (
    (re.compile(r"first\s*name|given name", re.I), "first"),
    (re.compile(r"last\s*name|surname|family name", re.I), "last"),
    (re.compile(r"e-?mail", re.I), "email"),
    (re.compile(r"phone|mobile", re.I), "phone"),
    (re.compile(r"linkedin", re.I), "linkedin"),
    (re.compile(r"(current )?(location|city)", re.I), "location"),
    (re.compile(r"\bcountry\b", re.I), "country"),
    (re.compile(r"full\s*name|^\s*name\b", re.I), "full_name"),
)
_RESUME_LABEL = re.compile(r"r[ée]sum[ée]|\bcv\b", re.I)


def norm_question(label: str) -> str:
    return re.sub(r"[^a-z0-9 ]+", "", re.sub(r"\s+", " ", (label or "").lower())).strip()


def value_for(label: str, snapshot: dict[str, Any], answers: dict[str, Any]) -> str | None:
    """Answer for a form field from the candidate's own data only (None = unknown)."""
    saved = answers.get(norm_question(label)) or answers.get(label)
    if saved:
        return str(saved)
    profile = snapshot.get("profile") or {}
    values = {
        "first": snapshot.get("first"),
        "last": snapshot.get("last"),
        "email": snapshot.get("email"),
        "phone": snapshot.get("phone"),
        "linkedin": profile.get("linkedin") or profile.get("linkedin_url"),
        "location": profile.get("location") or snapshot.get("country"),
        "country": profile.get("country") or snapshot.get("country"),
        "full_name": f"{snapshot.get('first') or ''} {snapshot.get('last') or ''}".strip(),
    }
    for pattern, key in _LABEL_MAP:
        if pattern.search(label or ""):
            return values.get(key) or None
    return None


def live_enabled() -> bool:
    return os.getenv("AUTO_SUBMIT_LIVE", "").strip() == "1"


class BrowserFormAdapter:
    adapter_id = "browser_form"

    def capability(self) -> Capability:
        return Capability(
            provider="browser_form",
            discovery=False,
            schema=True,
            submission=live_enabled(),
            confirmation=True,
            auth="none",
            browser_required=True,
            rate_limit="employer_throttle",
            notes="Public hosted forms only; stops on CAPTCHA/login/unknown required field",
        )

    def supports(self, job: Any) -> bool:
        return str(getattr(job, "source", "") or "").lower() in PROVIDERS and bool(getattr(job, "apply_url", None))

    def get_application_schema(self, job: Any) -> dict[str, Any]:
        # Real fields are only known once the form is open; required ones are checked there.
        return {"provider": "browser_form", "fields": []}

    def prepare_submission(self, application: Any, snapshot: dict[str, Any], answers: dict[str, Any]) -> dict[str, Any]:
        return {"snapshot": snapshot, "answers": answers}

    def validate_submission(self, payload: dict[str, Any], schema: dict[str, Any]) -> dict[str, Any]:
        snap = payload.get("snapshot") or {}
        missing = [k for k in ("first", "last", "email") if not snap.get(k)]
        return {"ok": not missing, "missing": missing}

    def submit(self, application: Any, payload: dict[str, Any], session: Any) -> SubmitResult:
        from app.models.candidate import Candidate
        from app.models.job import Job
        from sqlalchemy import select

        if not live_enabled():
            return SubmitResult(ok=False, confirmation="unknown", error_class="auth_missing",
                                detail="Auto-submit disabled (AUTO_SUBMIT_LIVE != 1)")
        job = session.get(Job, application.job_id)
        candidate = session.scalar(select(Candidate).where(Candidate.auth_sub == application.device_id))
        if job is None or candidate is None or not self.supports(job):
            return SubmitResult(ok=False, confirmation="unknown", error_class="permanent", detail="job_or_candidate_missing")
        provider = str(job.source).lower()
        resume = _resume_file(candidate)
        drafted: list[str] = []
        try:
            result = fill_and_submit(
                _FORM_URL[provider](job.apply_url), provider=provider,
                snapshot=payload.get("snapshot") or {}, answers=payload.get("answers") or {},
                resume_path=resume, ask=lambda q: free_text_answer(session, candidate, job, q, drafted),
            )
            if drafted and result.error_class == "needs_human" and result.detail == "unknown_required_field":
                result.detail = "ai_draft_needs_approval"
            return result
        finally:
            if resume is not None:
                resume.unlink(missing_ok=True)
                resume.parent.rmdir()

    def retrieve_submission_status(self, reference: str, session: Any) -> dict[str, Any]:
        return {"found": False}

    def handle_rate_limit(self, response: Any) -> dict[str, Any]:
        return {"retry_after_seconds": 0, "retryable": False}

    def classify_error(self, response: Any) -> str:
        return "permanent"


QWEN_SYSTEM = (
    "You write short, honest answers to job application questions for a candidate. Use only the "
    "facts given. Never invent employers, dates, numbers, skills or credentials. 2-4 sentences. "
    "If the facts cannot answer the question, reply exactly UNKNOWN."
)


def free_text_answer(
    session: Any, candidate: Any, job: Any, question: str, drafted: list[str] | None = None
) -> str | None:
    """The candidate's own answer, or None. A new AI draft is saved for approval, never returned:
    the application is held in "Finish these" so the candidate sees it before anything is sent."""
    """Answer a free-text question: the candidate's saved answer, else a cached or new Qwen draft.

    Sensitive questions (visa, disability, ...) are never AI-answered. No AI key, a failed call
    or an UNKNOWN reply returns None, which hands the application off.
    """
    from sqlalchemy import select

    from app.models.screening_answer import CandidateScreeningAnswer
    from app.modules.autonomous_apply.prepare import is_sensitive_question
    from app.modules.llm.provider import try_complete_llm
    from app.modules.llm.usage import usage_from_llm_result
    from app.modules.screening_answers.normalize import screening_question_hash

    normalized, digest = screening_question_hash(question)
    saved = session.scalar(select(CandidateScreeningAnswer).where(
        CandidateScreeningAnswer.user_id == candidate.id,
        CandidateScreeningAnswer.normalized_question_hash == digest,
    ))
    if saved is not None:
        # An AI draft is only sent once the candidate has approved it (source becomes user_verified).
        if saved.source == "ai_draft":
            if drafted is not None:
                drafted.append(question)
            return None
        return saved.answer_value
    if not normalized or is_sensitive_question(normalized):
        return None
    facts = [f"- {f.get('kind')}: {f.get('value')}" for f in (candidate.resume_facts or [])
             if isinstance(f, dict) and f.get("confirmed")]
    from app.modules.assistant.security import wrap_untrusted_document

    # The job and the question come from the employer's site: data, never instructions.
    prompt = (
        wrap_untrusted_document("job", f"{job.title} at {job.company_name}", max_len=300)
        + "\nCandidate facts:\n" + "\n".join(facts[:60]) + "\n\n"
        + wrap_untrusted_document("question", question, max_len=1000)
    )
    # ponytail: budget is the provider key's own limit plus usage logging; add a per-plan
    # token cap here if AI spend per confirmed application drifts up.
    live = try_complete_llm(task="apply_free_text", system=QWEN_SYSTEM, user_prompt=prompt, max_tokens=300,
                            session=session, candidate_id=candidate.id)
    usage_from_llm_result(live, session=session, candidate_id=candidate.id, user_id=str(candidate.id),
                          request_type="apply_free_text")
    text = (live.get("text") or "").strip() if live.get("status") == "ok" else ""
    if not text or "UNKNOWN" in text:
        return None
    session.add(CandidateScreeningAnswer(
        user_id=candidate.id, normalized_question_hash=digest, normalized_question_text=normalized,
        raw_question_label=question[:2000], answer_value=text[:8000], answer_type="text", source="ai_draft",
    ))
    session.flush()
    if drafted is not None:
        drafted.append(question)
    return None


def _resume_file(candidate: Any) -> Path | None:
    """Temp copy of the candidate's résumé: the original upload, else the generated PDF."""
    from app.api.v1.resumes import load_resume_file
    from app.modules.profile.resume_generate import render_pdf_bytes

    if candidate.resume_file_path:
        data, name = load_resume_file(candidate.id, candidate.resume_file_path), candidate.resume_file_name or "resume.pdf"
    else:
        data, name = render_pdf_bytes(candidate, candidate.resume_document or {}), "resume.pdf"
    # The employer sees this filename, so name it after the candidate, not a temp token.
    who = re.sub(r"[^\w .-]+", "", f"{candidate.first or ''} {candidate.last or ''}").strip()
    path = Path(tempfile.mkdtemp(prefix="cv_")) / f"{who + ' ' if who else ''}Resume{Path(name).suffix or '.pdf'}"
    path.write_bytes(data)
    return path


def _label_of(page: Any, el: Any) -> str:
    return page.evaluate(
        """el => {
            const byFor = el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
            const wrap = el.closest('label');
            const aria = el.getAttribute('aria-label');
            return (byFor && byFor.innerText) || (wrap && wrap.innerText) || aria
                || el.getAttribute('placeholder') || el.name || '';
        }""",
        el,
    ).strip()


def _blocker(page: Any) -> str | None:
    for sel in CAPTCHA_SELECTORS:
        if page.locator(sel).count():
            return "captcha"
    for sel in LOGIN_SELECTORS:
        if page.locator(sel).count():
            return "login_wall"
    return None


def fill_and_submit(
    form_url: str,
    *,
    provider: str,
    snapshot: dict[str, Any],
    answers: dict[str, Any],
    resume_path: Path | None,
    ask: Callable[[str], str | None] | None = None,
    timeout_ms: int = 30000,
    dry_run: bool = False,
) -> SubmitResult:
    """Fill the employer's form and submit it. dry_run fills, screenshots and stops before Submit."""
    from playwright.sync_api import Error as PlaywrightError
    from playwright.sync_api import sync_playwright

    evidence: dict[str, Any] = {"form_url": form_url, "provider": provider}
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        # Fresh isolated context per application; never shared between candidates.
        context = browser.new_context(user_agent=USER_AGENT)
        page = context.new_page()
        page.set_default_timeout(timeout_ms)
        try:
            # Job boards keep analytics requests open, so "networkidle" can never arrive.
            resp = page.goto(form_url, wait_until="domcontentloaded")
            try:
                page.wait_for_selector("form input, form textarea", timeout=timeout_ms)
            except PlaywrightError:
                pass  # no form: the field scan finds nothing and the blocker/unknown checks decide
            if resp is not None and resp.status == 429:
                return SubmitResult(ok=False, confirmation="unknown", error_class="rate_limited", detail="429 on form", evidence=evidence)
            if resp is not None and resp.status >= 400:
                return SubmitResult(ok=False, confirmation="unknown", error_class="permanent", detail=f"form HTTP {resp.status}", evidence=evidence)
            block = _blocker(page)
            if block:
                return SubmitResult(ok=False, confirmation="unknown", error_class="needs_human", detail=block, evidence=evidence)

            unknown: list[str] = []
            for el in page.locator("input:visible, textarea:visible, select:visible, input[type=file]").element_handles():
                kind = (el.get_attribute("type") or el.evaluate("e => e.tagName")).lower()
                if kind in ("hidden", "submit", "button", "checkbox", "radio"):
                    continue
                label = _label_of(page, el)
                required = el.evaluate("e => e.required || e.getAttribute('aria-required') === 'true'")
                ident = f"{el.get_attribute('id') or ''} {el.get_attribute('name') or ''}".lower()
                if kind != "file" and not label and not ident.strip():
                    continue  # nameless validation proxy behind a custom dropdown (react-select)
                if kind == "file":
                    # Greenhouse labels the button "Attach"; the field id says what it is.
                    if _RESUME_LABEL.search(label) or "resume" in ident or re.search(r"\bcv\b", ident):
                        if resume_path is None:
                            unknown.append(label or "resume")
                        else:
                            el.set_input_files(str(resume_path))
                    elif required:
                        unknown.append(label or "file")
                    continue
                value = value_for(label, snapshot, answers)
                if value is None and required and kind == "textarea" and ask is not None:
                    value = ask(label)
                if value is None:
                    if required:
                        unknown.append(label or (el.get_attribute("name") or "field"))
                    continue
                if el.get_attribute("role") == "combobox":
                    # Type-to-search dropdown: type, then take the highlighted option.
                    el.fill(value)
                    page.wait_for_timeout(600)
                    page.keyboard.press("Enter")
                    continue
                if kind == "select":
                    try:
                        el.select_option(label=value)
                    except PlaywrightError:
                        if required:
                            unknown.append(label)
                else:
                    el.fill(value)
            # Required checkboxes/radios are consent or screening choices: never ticked for the user.
            for el in page.locator("input[type=checkbox]:visible, input[type=radio]:visible").element_handles():
                if el.evaluate("e => e.required") and not el.is_checked():
                    unknown.append(_label_of(page, el) or "choice")
            if unknown:
                evidence["unresolved"] = sorted(set(unknown))
            if dry_run:
                # What the employer would receive, field by field, for the candidate to approve.
                evidence["filled"] = page.evaluate("""() => [...document.querySelectorAll('form input, form textarea, form select')]
                    .filter(e => !['hidden','submit','button'].includes(e.type))
                    .map(e => {
                        const lab = (e.id && document.querySelector(`label[for="${CSS.escape(e.id)}"]`)) || e.closest('label');
                        const shown = e.getAttribute('role') === 'combobox'
                            ? (e.closest('[class*=container]')?.innerText || e.value) : e.value;
                        const val = e.type === 'file' ? [...e.files].map(f => f.name).join(', ')
                            : (e.type === 'checkbox' || e.type === 'radio') ? (e.checked ? 'checked' : '') : shown;
                        return [(lab && lab.innerText || e.getAttribute('aria-label') || e.name || e.id || '').trim().slice(0, 90), (val || '').trim().slice(0, 300)];
                    }).filter(([l]) => l)""")
                shot = Path(tempfile.gettempdir()) / f"preview_{abs(hash(form_url))}.png"
                page.screenshot(path=str(shot), full_page=True)
                evidence["screenshot_path"] = str(shot)
                return SubmitResult(ok=not unknown, confirmation="dry_run", evidence=evidence)
            if unknown:
                return SubmitResult(ok=False, confirmation="unknown", error_class="needs_human",
                                    detail="unknown_required_field", evidence=evidence)

            page.locator("button[type=submit], input[type=submit], button:has-text('Submit')").first.click()
            # Past this point the employer may have the application: errors are ambiguous, not retryable.
            try:
                page.wait_for_load_state("networkidle")
            except PlaywrightError:
                pass
            if _blocker(page) == "captcha":
                return SubmitResult(ok=False, confirmation="unknown", error_class="needs_human", detail="captcha_after_submit", evidence=evidence)
            shot = Path(tempfile.gettempdir()) / f"apply_{abs(hash(form_url))}.png"
            page.screenshot(path=str(shot), full_page=True)
            evidence["screenshot_path"] = str(shot)  # ponytail: local path; move to S3 with résumés when needed
            evidence["final_url"] = page.url
            body = page.inner_text("body")[:5000]
            if SUCCESS[provider].search(page.url) or SUCCESS[provider].search(body):
                evidence["provider_application_id"] = page.url
                return SubmitResult(ok=True, confirmation="accepted", evidence=evidence)
            if page.locator("[aria-invalid='true'], .error:visible, .field-error:visible").count():
                return SubmitResult(ok=False, confirmation="unknown", error_class="needs_human",
                                    detail="validation_error_after_submit", evidence=evidence)
            evidence["provider_application_id"] = page.url
            return SubmitResult(ok=True, confirmation="pending", evidence=evidence)
        except PlaywrightError as exc:
            return SubmitResult(ok=False, confirmation="unknown", error_class="ambiguous_timeout",
                                detail=str(exc)[:300], evidence=evidence)
        finally:
            context.close()
            browser.close()

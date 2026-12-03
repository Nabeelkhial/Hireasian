"""OpenAI-compatible chat completions (GroqCloud / OpenAI) with timeout, retry, and budgets.

Server-side keys only. Never logs secrets. Does not invent model output when blocked/failed.
Never silently switches models — always records the configured provider and model used.
"""

from __future__ import annotations

import json
import logging
import os
import time
import urllib.error
import urllib.request
from typing import Any

logger = logging.getLogger(__name__)

_MAX_INPUT_CHARS = 12_000
_DEFAULT_MAX_TOKENS = 800
_DEFAULT_TIMEOUT_SEC = 30
_USER_AGENT = "HireAsian/0.1 (ai-gateway)"

# Rough estimate only — not billed amounts. Override via env when known.
_DEFAULT_COST_IN_PER_M = 0.15
_DEFAULT_COST_OUT_PER_M = 0.60


def _env(name: str, default: str = "") -> str:
    return (os.getenv(name) or default).strip()


def _provider_name() -> str:
    raw = _env("AI_PROVIDER", "openai").lower()
    if raw in ("groq", "groqcloud"):
        return "groq"
    if raw in ("openai", "openai_compatible", ""):
        # Prefer groq label when only GROQ_API_KEY is set
        if _env("GROQ_API_KEY") and not (_env("OPENAI_API_KEY") or _env("AI_PROVIDER_API_KEY")):
            return "groq"
        return "openai_compatible"
    return raw


def _resolve_api_key() -> str:
    provider = _provider_name()
    if provider == "groq":
        return _env("GROQ_API_KEY") or _env("AI_PROVIDER_API_KEY") or _env("OPENAI_API_KEY")
    return _env("OPENAI_API_KEY") or _env("AI_PROVIDER_API_KEY") or _env("GROQ_API_KEY")


def _resolve_base_url() -> str:
    explicit = _env("AI_BASE_URL") or _env("AI_PROVIDER_BASE_URL")
    if explicit:
        return explicit.rstrip("/")
    if _provider_name() == "groq":
        return "https://api.groq.com/openai/v1"
    return "https://api.openai.com/v1"


def _resolve_model() -> str:
    explicit = _env("AI_MODEL") or _env("AI_PROVIDER_MODEL")
    if explicit:
        return explicit
    if _provider_name() == "groq":
        return "qwen/qwen3.8-27b"
    return "gpt-4o-mini"


def _timeout_sec() -> float:
    raw = _env("AI_TIMEOUT_SECONDS", str(_DEFAULT_TIMEOUT_SEC))
    try:
        return max(1.0, float(raw))
    except ValueError:
        return float(_DEFAULT_TIMEOUT_SEC)


def _redact(text: str) -> str:
    key = _resolve_api_key()
    if key and key in text:
        return text.replace(key, "***")
    # Common key prefixes
    for prefix in ("gsk_", "sk-"):
        if prefix in text:
            import re

            return re.sub(rf"{prefix}[A-Za-z0-9_-]+", f"{prefix}***", text)
    return text


def llm_provider_status() -> dict[str, Any]:
    key = _resolve_api_key()
    provider = _provider_name()
    model = _resolve_model()
    base = _resolve_base_url()
    detail = None
    if not key:
        detail = (
            "GROQ_API_KEY not set"
            if provider == "groq"
            else "OPENAI_API_KEY / AI_PROVIDER_API_KEY / GROQ_API_KEY not set"
        )
    return {
        "provider": provider,
        "configured": bool(key),
        "status": "ready" if key else "blocked",
        "model": model,
        "base_url": base,
        "timeout_seconds": _timeout_sec(),
        "detail": detail,
    }


def _estimate_cost_usd(tokens_in: int, tokens_out: int) -> float:
    try:
        cin = float(_env("AI_COST_INPUT_PER_MTOK", str(_DEFAULT_COST_IN_PER_M)))
        cout = float(_env("AI_COST_OUTPUT_PER_MTOK", str(_DEFAULT_COST_OUT_PER_M)))
    except ValueError:
        cin, cout = _DEFAULT_COST_IN_PER_M, _DEFAULT_COST_OUT_PER_M
    return (tokens_in * cin + tokens_out * cout) / 1_000_000


def try_complete_llm(
    *,
    task: str,
    system: str,
    user_prompt: str,
    max_tokens: int = _DEFAULT_MAX_TOKENS,
    tools: list[dict[str, Any]] | None = None,
    tool_choice: str | dict[str, Any] | None = None,
    response_format: dict[str, Any] | None = None,
    temperature: float = 0.2,
    messages: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Call OpenAI-compatible chat completions. Returns status blocked|failed|ok."""
    status = llm_provider_status()
    if not status["configured"]:
        return {
            "status": "blocked",
            "detail": status["detail"],
            "provider": status["provider"],
            "model": status["model"],
            "base_url": status["base_url"],
        }

    prompt_len = len(user_prompt) + len(system)
    if messages:
        prompt_len = sum(len(str(m.get("content") or "")) for m in messages)
    if prompt_len > _MAX_INPUT_CHARS:
        return {
            "status": "failed",
            "detail": f"Prompt exceeds token budget ({prompt_len} chars)",
            "provider": status["provider"],
            "model": status["model"],
        }

    api_key = _resolve_api_key()
    base = status["base_url"]
    model = status["model"]
    if messages is None:
        messages = [
            {"role": "system", "content": system},
            {"role": "user", "content": user_prompt},
        ]
    payload: dict[str, Any] = {
        "model": model,
        "messages": messages,
        "max_tokens": max_tokens,
        "temperature": temperature,
    }
    if tools:
        payload["tools"] = tools
    if tool_choice is not None:
        payload["tool_choice"] = tool_choice
    if response_format:
        payload["response_format"] = response_format

    body_bytes = json.dumps(payload).encode()
    timeout = _timeout_sec()
    last_err: str | None = None
    provider_request_id: str | None = None
    t0 = time.perf_counter()

    for attempt in range(3):
        req = urllib.request.Request(
            f"{base}/chat/completions",
            data=body_bytes,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
                "Accept": "application/json",
                "User-Agent": _USER_AGENT,
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                raw = resp.read().decode() or "{}"
                provider_request_id = (
                    resp.headers.get("x-request-id")
                    or resp.headers.get("x-groq-id")
                    or None
                )
                body = json.loads(raw)
            if not isinstance(body, dict):
                last_err = "Malformed response: not a JSON object"
                break
            choices = body.get("choices") or []
            message: dict[str, Any] = {}
            text = ""
            tool_calls: list[dict[str, Any]] = []
            if choices and isinstance(choices[0], dict):
                message = choices[0].get("message") or {}
                text = (message.get("content") or "") if isinstance(message, dict) else ""
                tool_calls = list(message.get("tool_calls") or []) if isinstance(message, dict) else []
            usage = body.get("usage") or {}
            tokens_in = int(usage.get("prompt_tokens") or 0)
            tokens_out = int(usage.get("completion_tokens") or 0)
            total_tokens = int(usage.get("total_tokens") or (tokens_in + tokens_out))
            req_id = (
                body.get("id")
                or provider_request_id
                or None
            )
            duration_ms = round((time.perf_counter() - t0) * 1000, 1)
            cost_usd = _estimate_cost_usd(tokens_in, tokens_out)
            # Prefer provider-reported model if present, but record configured too
            returned_model = body.get("model") or model
            return {
                "status": "ok",
                "text": (text or "").strip(),
                "message": message,
                "tool_calls": tool_calls,
                "provider": status["provider"],
                "model": returned_model,
                "configured_model": model,
                "base_url": base,
                "tokens_in": tokens_in,
                "tokens_out": tokens_out,
                "total_tokens": total_tokens,
                "cost_usd": round(cost_usd, 6),
                "cost_is_estimate": True,
                "task": task,
                "attempt": attempt + 1,
                "duration_ms": duration_ms,
                "provider_request_id": req_id,
            }
        except urllib.error.HTTPError as exc:
            err_body = _redact(exc.read().decode(errors="replace")[:500])
            last_err = f"HTTP {exc.code}: {err_body}"
            provider_request_id = exc.headers.get("x-request-id") if exc.headers else None
            if exc.code in (429, 500, 502, 503) and attempt < 2:
                time.sleep(0.5 * (2**attempt))
                continue
            break
        except TimeoutError:
            last_err = f"Timeout after {timeout}s"
            if attempt < 2:
                time.sleep(0.5 * (2**attempt))
                continue
            break
        except json.JSONDecodeError:
            last_err = "Malformed response: invalid JSON"
            break
        except Exception as exc:  # noqa: BLE001
            last_err = _redact(str(exc))
            if attempt < 2:
                time.sleep(0.5 * (2**attempt))
                continue
            break

    duration_ms = round((time.perf_counter() - t0) * 1000, 1)
    logger.warning(
        "llm.complete_failed task=%s provider=%s model=%s duration_ms=%s detail=%s",
        task,
        status["provider"],
        model,
        duration_ms,
        _redact(last_err or ""),
    )
    return {
        "status": "failed",
        "detail": _redact(last_err or "LLM request failed"),
        "provider": status["provider"],
        "model": model,
        "base_url": base,
        "duration_ms": duration_ms,
        "provider_request_id": provider_request_id,
        "task": task,
    }

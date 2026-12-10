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
from functools import lru_cache
from typing import Any

logger = logging.getLogger(__name__)

_MAX_INPUT_CHARS = 12_000
_DEFAULT_MAX_TOKENS = 800
_DEFAULT_TIMEOUT_SEC = 30
_USER_AGENT = "OpenJobClaw/0.1 (ai-gateway)"

# Rough estimate only — not billed amounts. Override via env when known.
_DEFAULT_COST_IN_PER_M = 0.15
_DEFAULT_COST_OUT_PER_M = 0.60


def _env(name: str, default: str = "") -> str:
    return (os.getenv(name) or default).strip()


def _provider_name() -> str:
    raw = _env("AI_PROVIDER", "openai").lower()
    if raw in ("groq", "groqcloud"):
        return "groq"
    if raw == "bedrock":
        return "bedrock"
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
    if _provider_name() == "bedrock":
        return "us.anthropic.claude-haiku-5-5"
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


def _bedrock_configured() -> bool:
    # boto3 reads these itself; we only check that one is present, never their values.
    if any(_env(n) for n in ("AWS_BEARER_TOKEN_BEDROCK", "AWS_ACCESS_KEY_ID", "AWS_PROFILE", "AWS_ROLE_ARN")):
        return True
    return _instance_role_available()


@lru_cache(maxsize=1)
def _instance_role_available() -> bool:
    """On EC2 the server's IAM role is the credential: no key stored anywhere. Checked once."""
    if (_env("AWS_USE_INSTANCE_ROLE") or "").lower() not in ("1", "true", "yes"):
        return False
    try:
        import boto3

        return boto3.Session().get_credentials() is not None
    except Exception:  # noqa: BLE001
        return False


def llm_provider_status() -> dict[str, Any]:
    if _provider_name() == "bedrock":
        ok = _bedrock_configured()
        return {
            "provider": "bedrock",
            "configured": ok,
            "status": "ready" if ok else "blocked",
            "model": _resolve_model(),
            "base_url": f"bedrock-runtime:{_env('AWS_REGION', 'us-east-1')}",
            "timeout_seconds": _timeout_sec(),
            "detail": None if ok else "AWS_BEARER_TOKEN_BEDROCK / AWS credentials not set",
        }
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


def _complete_uncached(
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
    session: Any | None = None,
    candidate_id: Any | None = None,
) -> dict[str, Any]:
    """Call the configured provider. Returns status blocked|failed|ok.

    Pass `session` (and `candidate_id` for candidate features) so the spend guard can enforce the
    global USD caps and per-candidate limits; without a session only AI_ENABLED is checked.
    """
    from app.modules.llm.limits import budget_block_reason

    status = llm_provider_status()
    reason = budget_block_reason(session, candidate_id)
    if reason is None and _breaker_open(status["provider"]):
        reason = "circuit_open"
    if reason:
        logger.info("llm.blocked task=%s reason=%s", task, reason)
        return {"status": "blocked", "detail": reason, "provider": status["provider"], "model": status["model"]}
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

    if status["provider"] == "bedrock":
        return _breaker_record(status["provider"], _complete_bedrock(
            task=task, system=system, user_prompt=user_prompt, messages=messages,
            max_tokens=max_tokens, tools=tools, status=status,
        ))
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
            _breaker_ok(status["provider"])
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
    _breaker_fail(status["provider"])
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


# --- Circuit breaker: after AI_BREAKER_THRESHOLD failures in a row, skip the provider for
# AI_BREAKER_COOLDOWN_SECONDS instead of paying 3 retries on every request.
# ponytail: per process, in memory; share it through Redis if many API workers hammer a dead provider.
_BREAKER: dict[str, tuple[int, float]] = {}


def _breaker_open(provider: str) -> bool:
    fails, opened_at = _BREAKER.get(provider, (0, 0.0))
    threshold = int(_env("AI_BREAKER_THRESHOLD", "5") or 5)
    cooldown = float(_env("AI_BREAKER_COOLDOWN_SECONDS", "60") or 60)
    return fails >= threshold and time.monotonic() - opened_at < cooldown


def _breaker_ok(provider: str) -> None:
    _BREAKER.pop(provider, None)


def _breaker_fail(provider: str) -> None:
    fails, _ = _BREAKER.get(provider, (0, 0.0))
    _BREAKER[provider] = (fails + 1, time.monotonic())


def _breaker_record(provider: str, result: dict[str, Any]) -> dict[str, Any]:
    if result.get("status") == "ok":
        _breaker_ok(provider)
    elif result.get("status") == "failed":
        _breaker_fail(provider)
    return result


def reset_breakers() -> None:
    _BREAKER.clear()


@lru_cache(maxsize=1)
def _bedrock_client():
    import boto3  # imported lazily: only Bedrock deployments need it
    from botocore.config import Config

    return boto3.client(
        "bedrock-runtime",
        region_name=_env("AWS_REGION", "us-east-1"),
        config=Config(read_timeout=_timeout_sec(), connect_timeout=10, retries={"max_attempts": 2, "mode": "standard"}),
    )


def _complete_bedrock(
    *,
    task: str,
    system: str,
    user_prompt: str,
    messages: list[dict[str, Any]] | None,
    max_tokens: int,
    tools: list[dict[str, Any]] | None,
    status: dict[str, Any],
) -> dict[str, Any]:
    """Amazon Bedrock Converse (non-streaming). Same result shape as the OpenAI-compatible path."""
    base = {"provider": "bedrock", "model": status["model"], "base_url": status["base_url"], "task": task}
    if tools:
        # ponytail: the tool loop speaks OpenAI tool format; callers fall back to the no-tool path.
        return {**base, "status": "failed", "detail": "tools not supported on the Bedrock path yet"}
    from botocore.exceptions import BotoCoreError, ClientError

    if messages:
        system_text = "\n\n".join(str(m.get("content") or "") for m in messages if m.get("role") == "system")
        convo = [
            {"role": m["role"], "content": [{"text": str(m.get("content") or "")}]}
            for m in messages
            if m.get("role") in ("user", "assistant") and m.get("content")
        ]
    else:
        system_text, convo = system, [{"role": "user", "content": [{"text": user_prompt}]}]
    t0 = time.perf_counter()
    try:
        resp = _bedrock_client().converse(
            modelId=status["model"],
            system=[{"text": system_text}] if system_text else [],
            messages=convo,
            inferenceConfig={"maxTokens": int(max_tokens)},
        )
    except (ClientError, BotoCoreError) as exc:
        code = getattr(exc, "response", {}).get("Error", {}).get("Code") if isinstance(exc, ClientError) else type(exc).__name__
        duration_ms = round((time.perf_counter() - t0) * 1000, 1)
        logger.warning("llm.bedrock_failed task=%s model=%s code=%s", task, status["model"], code)
        return {**base, "status": "failed", "detail": f"Bedrock error: {code}", "duration_ms": duration_ms}
    duration_ms = round((time.perf_counter() - t0) * 1000, 1)
    parts = (resp.get("output") or {}).get("message", {}).get("content") or []
    text = "".join(p.get("text", "") for p in parts if isinstance(p, dict))
    usage = resp.get("usage") or {}
    tokens_in, tokens_out = int(usage.get("inputTokens") or 0), int(usage.get("outputTokens") or 0)
    stop = resp.get("stopReason")
    if stop not in ("end_turn", "max_tokens", "stop_sequence"):
        # refusals / guardrails: report as failed so callers use the deterministic result
        return {**base, "status": "failed", "detail": f"stop_reason={stop}", "duration_ms": duration_ms,
                "tokens_in": tokens_in, "tokens_out": tokens_out,
                "cost_usd": round(_estimate_cost_usd(tokens_in, tokens_out), 6), "cost_is_estimate": True}
    return {
        **base,
        "status": "ok",
        "text": text.strip(),
        "message": {"role": "assistant", "content": text},
        "tool_calls": [],
        "configured_model": status["model"],
        "tokens_in": tokens_in,
        "tokens_out": tokens_out,
        "total_tokens": tokens_in + tokens_out,
        "cost_usd": round(_estimate_cost_usd(tokens_in, tokens_out), 6),
        "cost_is_estimate": True,
        "attempt": 1,
        "duration_ms": duration_ms,
        "provider_request_id": (resp.get("ResponseMetadata") or {}).get("RequestId"),
        "stop_reason": stop,
    }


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
    session: Any | None = None,
    candidate_id: Any | None = None,
) -> dict[str, Any]:
    """Call the configured provider. Returns status blocked|failed|ok.

    Pass `session` (and `candidate_id` for candidate features) so the spend guard can enforce the
    global USD caps and per-candidate limits; without a session only AI_ENABLED is checked.
    Candidate-scoped, tool-free answers are cached (see modules/llm/cache.py); a cache hit costs
    nothing and is served even when the budget is used up.
    """
    from app.modules.llm import cache

    key = None
    if candidate_id and not tools:
        status = llm_provider_status()
        key = cache.cache_key(
            scope=f"candidate:{candidate_id}", task=task, provider=status["provider"], model=status["model"],
            parts=[system, user_prompt, messages, max_tokens, response_format],
        )
        hit = cache.get(key)
        if hit:
            return {**hit, "cache_hit": True, "tokens_in": 0, "tokens_out": 0, "total_tokens": 0,
                    "cost_usd": 0.0, "duration_ms": 0.0}
    result = _complete_uncached(
        task=task, system=system, user_prompt=user_prompt, max_tokens=max_tokens, tools=tools,
        tool_choice=tool_choice, response_format=response_format, temperature=temperature,
        messages=messages, session=session, candidate_id=candidate_id,
    )
    if key and result.get("status") == "ok" and (result.get("text") or "").strip():
        cache.put(key, result)
    return result

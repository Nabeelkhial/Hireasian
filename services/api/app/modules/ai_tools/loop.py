"""Bounded tool-calling loop — prevents infinite tool-call cycles."""

from __future__ import annotations

import json
from typing import Any

from app.modules.ai_tools.registry import (
    TOOL_DEFINITIONS,
    ToolAuthContext,
    default_allowlist,
    execute_tool,
    max_tool_iterations,
)
from app.modules.llm.provider import try_complete_llm
from app.modules.llm.usage import usage_from_llm_result


def run_with_tools(
    *,
    task: str,
    system: str,
    user_prompt: str,
    auth: ToolAuthContext,
    session: Any | None = None,
    max_tokens: int = 700,
) -> dict[str, Any]:
    """Call the model with allowlisted tools; execute up to max_tool_iterations rounds."""
    allowed = auth.allowed_tools or default_allowlist(auth.actor_type)
    tools = [t for t in TOOL_DEFINITIONS if t["function"]["name"] in allowed]
    messages: list[dict[str, Any]] = [
        {"role": "system", "content": system},
        {"role": "user", "content": user_prompt},
    ]
    last: dict[str, Any] = {"status": "blocked", "detail": "no attempt"}
    tool_trace: list[dict[str, Any]] = []

    for _round in range(max_tool_iterations()):
        last = try_complete_llm(
            task=task,
            system=system,
            user_prompt=user_prompt,
            messages=messages,
            tools=tools or None,
            tool_choice="auto" if tools else None,
            max_tokens=max_tokens,
            session=session,
            candidate_id=auth.candidate_id,
        )
        if session is not None:
            usage_from_llm_result(
                last,
                session=session,
                user_id=auth.user_id,
                organization_id=auth.organization_id,
                candidate_id=auth.candidate_id,
                request_type=task,
            )
        if last.get("status") != "ok":
            return {**last, "tool_trace": tool_trace, "rounds": _round + 1}

        tool_calls = last.get("tool_calls") or []
        if not tool_calls:
            return {**last, "tool_trace": tool_trace, "rounds": _round + 1}

        messages.append(
            {
                "role": "assistant",
                "content": last.get("text") or None,
                "tool_calls": tool_calls,
            }
        )
        for call in tool_calls:
            fn = (call.get("function") or {}) if isinstance(call, dict) else {}
            name = str(fn.get("name") or "")
            raw_args = fn.get("arguments")
            result = execute_tool(name, raw_args, auth=auth)
            tool_trace.append({"tool": name, "ok": result.get("ok"), "error": result.get("error")})
            messages.append(
                {
                    "role": "tool",
                    "tool_call_id": call.get("id") or name,
                    "content": json.dumps(result)[:4000],
                }
            )

    return {
        "status": "failed",
        "detail": "Tool-call iteration limit reached",
        "provider": last.get("provider"),
        "model": last.get("model"),
        "tool_trace": tool_trace,
        "text": last.get("text") or "",
        "rounds": max_tool_iterations(),
    }

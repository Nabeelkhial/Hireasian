"""OpenUI: server-driven screens and the generative-UI assistant.

GET  /ui/screens/{screen_id}  OpenUI Lang source for a mobile screen (app/openui/screens/*.oui).
POST /ui/assistant            Streams an assistant answer as OpenUI Lang text via OpenUI Gateway,
                              or straight from Amazon Bedrock when OPENUI_PROVIDER=bedrock.

The Gateway key (THESYS_API_KEY) stays on this server. The system prompt is the Gateway
`cloud` config built from the answer library spec, which the mobile app exports with
`pnpm --filter @hireasian/mobile openui:spec` (writes app/openui/answer.spec.json). Gateway
validates and corrects the stream against that spec, so the app never renders broken UI.

Bedrock (bring your own model): boto3 reads AWS_BEARER_TOKEN_BEDROCK (or normal AWS credentials) and
AWS_REGION; OPENUI_BEDROCK_MODEL picks the model. Without Gateway nothing corrects the stream, so the
model gets the full prompt (app/openui/answer.prompt.txt, from `pnpm --filter @hireasian/mobile openui:prompt`).
"""

from __future__ import annotations

import hashlib
import json
import logging
import os
import re
from collections.abc import AsyncIterator
from functools import lru_cache
from pathlib import Path
from typing import Literal

import httpx
from fastapi import APIRouter, Depends, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, Field

from sqlalchemy.orm import Session

from app.auth import get_current_candidate
from app.db import get_session
from app.models.candidate import Candidate
from app.modules.llm.limits import budget_block_reason
from app.modules.llm.provider import _estimate_cost_usd
from app.modules.llm.usage import record_ai_usage
from app.modules.rate_limit import check_rate_limit

log = logging.getLogger(__name__)
router = APIRouter(prefix="/ui", tags=["openui"])

OPENUI_DIR = Path(__file__).resolve().parents[2] / "openui"
SCREENS_DIR = OPENUI_DIR / "screens"
SPEC_PATH = OPENUI_DIR / "answer.spec.json"
PROMPT_PATH = OPENUI_DIR / "answer.prompt.txt"
NOT_CONFIGURED = "The AI assistant isn't configured on this server yet."
GATEWAY_URL = "https://api.thesys.dev/v1/chat/completions"
SCREEN_ID = re.compile(r"^[a-z][a-z0-9_-]{0,40}$")

# Trusted app instructions per surface. Never put user text here.
BASE_RULES = (
    "You are HireAsian AI, a career assistant for job seekers in Asia and beyond. "
    "Answer with the HireAsian component library only. Open with one Text sentence that answers the question. "
    "Use Query(\"matches\" | \"applications\" | \"saved\" | \"today\" | \"job\") to show the user's real data; "
    "never invent jobs, companies, salaries, scores or application statuses. "
    "Fit scores describe skill and experience overlap; never call them a chance or probability of being hired. "
    "Never ask for or reason about age, gender, ethnicity, religion, marital status, photos or immigration status. "
    "Actions may open screens (@Navigate) or save a job (@SaveJob); never claim to apply, pay or message anyone. "
    "End with FollowUps holding 2-3 short next questions."
)
SURFACE_RULES = {
    "career": "Help the user plan their search: roles that fit, skills to build, what to do this week.",
    "job_fit": "Explain one job's fit score: the strongest matches, the gaps, and what would raise it. Use Query(\"job\", {id: \"<context_id>\"}) for the data.",
    "resume": "Review the user's resume quality: weakest areas first, concrete rewrites with numbers, missing keywords.",
    "interview": "Coach interview answers: likely questions, STAR structure, and specific feedback on the user's answer.",
}


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=8000)


class AssistantIn(BaseModel):
    surface: Literal["career", "job_fit", "resume", "interview"] = "career"
    context_id: str | None = Field(default=None, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")
    messages: list[ChatTurn] = Field(min_length=1, max_length=30)


@router.get("/screens/{screen_id}")
def get_screen(screen_id: str) -> JSONResponse:
    if not SCREEN_ID.match(screen_id):
        raise HTTPException(status_code=404, detail="Screen not found")
    path = SCREENS_DIR / f"{screen_id}.oui"
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Screen not found")
    source = path.read_text(encoding="utf-8")
    version = hashlib.sha1(source.encode()).hexdigest()[:12]
    return JSONResponse(
        {"data": {"id": screen_id, "version": version, "source": source}},
        headers={"Cache-Control": "public, max-age=300", "ETag": f'"{version}"'},
    )


@lru_cache(maxsize=1)
def _cloud_config() -> str:
    """Port of lang-core 1.3 generateCloudConfig (parser/cloud-config.ts): the `]]>openui:config` block.

    chatLibrary is the spec without `components` (it keeps root, actions, functions, schema, ...);
    only examples / preamble / additionalRules go to systemPromptOptions. Compact JSON, like JSON.stringify.
    """
    if not SPEC_PATH.is_file():
        raise RuntimeError(f"Missing {SPEC_PATH}. Run: pnpm --filter @hireasian/mobile openui:spec")
    spec = json.loads(SPEC_PATH.read_text(encoding="utf-8"))
    chat_library = {k: v for k, v in spec.items() if k != "components"}
    options = spec.get("promptOptions") or {}
    picked = {k: options[k] for k in ("examples", "preamble", "additionalRules") if options.get(k)}
    config: dict = {"chatLibrary": chat_library}
    if picked:
        config["systemPromptOptions"] = picked
    return "]]>openui:config\n" + json.dumps(config, separators=(",", ":"), ensure_ascii=False)


def _rules(surface: str, context_id: str | None) -> str:
    rules = SURFACE_RULES[surface]
    return rules.replace("<context_id>", context_id) if context_id else rules


def _system_prompt(surface: str, context_id: str | None) -> str:
    # Same as generateSystemPrompt({cloud: true, instructions}): block, newline, trusted app instructions.
    return _cloud_config() + "\n" + BASE_RULES + "\n" + _rules(surface, context_id)


@lru_cache(maxsize=1)
def _direct_prompt() -> str:
    """generateSystemPrompt({library, promptOptions}) output: what a model needs without Gateway."""
    if not PROMPT_PATH.is_file():
        raise RuntimeError(f"Missing {PROMPT_PATH}. Run: pnpm --filter @hireasian/mobile openui:prompt")
    return PROMPT_PATH.read_text(encoding="utf-8")


def _converse_messages(turns: list[ChatTurn]) -> list[dict]:
    """Converse wants user first and strict user/assistant alternation; the app drops failed turns, so merge."""
    out: list[dict] = []
    for t in turns:
        if not out and t.role != "user":
            continue
        if out and out[-1]["role"] == t.role:
            out[-1]["content"][0]["text"] += "\n\n" + t.content
        else:
            out.append({"role": t.role, "content": [{"text": t.content}]})
    return out


@lru_cache(maxsize=1)
def _bedrock():
    import boto3  # ponytail: imported here so Gateway-only deploys never load it

    return boto3.client("bedrock-runtime", region_name=os.getenv("AWS_REGION", "us-east-1"))


STREAM_ERRORS = (
    "internalServerException", "modelStreamErrorException", "throttlingException",
    "validationException", "serviceUnavailableException",
)


async def _bedrock_answer(body: AssistantIn, candidate: Candidate, session: Session | None = None):
    from botocore.exceptions import BotoCoreError, ClientError, NoCredentialsError

    try:
        system = _direct_prompt() + "\n\n" + BASE_RULES + "\n" + _rules(body.surface, body.context_id)
    except RuntimeError as exc:
        log.error("openui prompt missing: %s", exc)
        return JSONResponse({"error": NOT_CONFIGURED}, status_code=503)
    try:
        resp = await run_in_threadpool(
            _bedrock().converse_stream,
            modelId=os.getenv("OPENUI_BEDROCK_MODEL", "us.anthropic.claude-haiku-5-5"),
            system=[{"text": system}],
            messages=_converse_messages(body.messages),
            inferenceConfig={"maxTokens": 4096},
            requestMetadata={"candidate": str(candidate.id)},
        )
    except NoCredentialsError:
        log.error("openui bedrock: no AWS credentials (set AWS_BEARER_TOKEN_BEDROCK)")
        return JSONResponse({"error": NOT_CONFIGURED}, status_code=503)
    except ClientError as exc:
        code = exc.response.get("Error", {}).get("Code", "")
        log.warning("openui bedrock refused: %s", code)
        status = 429 if code == "ThrottlingException" else 502
        return JSONResponse({"error": "The AI service couldn't answer right now."}, status_code=status)
    except BotoCoreError as exc:
        log.warning("openui bedrock unreachable: %s", type(exc).__name__)
        return JSONResponse({"error": "The AI service couldn't answer right now."}, status_code=502)

    stream = resp["stream"]
    model_id = os.getenv("OPENUI_BEDROCK_MODEL", "us.anthropic.claude-haiku-5-5")
    bind = session.get_bind() if session is not None else None  # request session may close before the stream ends
    usage: dict = {}

    def record() -> None:
        if bind is None:
            return
        tin, tout = int(usage.get("inputTokens") or 0), int(usage.get("outputTokens") or 0)
        try:
            with Session(bind=bind) as s:
                record_ai_usage(
                    session=s, user_id=str(candidate.id), candidate_id=candidate.id, provider="bedrock",
                    model=model_id, request_type="openui_assistant", tokens_in=tin, tokens_out=tout,
                    success=bool(usage), estimated_cost_usd=round(_estimate_cost_usd(tin, tout), 6),
                    status="ok" if usage else "failed",
                )
                s.commit()
        except Exception as exc:  # noqa: BLE001 - usage logging must never break the answer
            log.warning("openui usage not recorded: %s", type(exc).__name__)

    def text_stream():  # sync: StreamingResponse iterates it in the threadpool
        try:
            for event in stream:
                if "metadata" in event:
                    usage.update(event["metadata"].get("usage") or {})
                failed = next((k for k in STREAM_ERRORS if k in event), None)
                if failed:
                    log.warning("openui bedrock stopped mid-stream: %s", failed)
                    yield _error_answer("The AI service stopped. Try again.")
                    return
                delta = event.get("contentBlockDelta", {}).get("delta", {}).get("text")
                if delta:
                    yield delta
        except (ClientError, BotoCoreError) as exc:
            log.warning("openui bedrock stream error: %s", type(exc).__name__)
            yield _error_answer("The AI service stopped. Try again.")
        finally:
            stream.close()
            record()

    return StreamingResponse(text_stream(), media_type="text/plain; charset=utf-8", headers={"Cache-Control": "no-store"})


def _error_answer(message: str) -> str:
    """A refusal mid-stream still renders as UI: an Empty card with Gateway's own message."""
    safe = message.replace("\\", " ").replace('"', "'").replace("\n", " ")[:300]
    return f'\nroot = Answer([Empty("error", "Couldn\'t finish this answer", "{safe}")])\n'


@router.post("/assistant")
async def assistant(
    body: AssistantIn,
    candidate: Candidate = Depends(get_current_candidate),
    session: Session = Depends(get_session),
):
    if os.getenv("OPENUI_PROVIDER", "gateway").lower() == "bedrock":
        check_rate_limit(f"openui_assistant:{candidate.id}", limit=30, window_seconds=3600)
        # Same spend guard as every other model call (kill switch, global USD caps, candidate limits).
        reason = budget_block_reason(session, candidate.id)
        if reason:
            log.info("openui bedrock blocked: %s", reason)
            mine = reason.startswith("candidate_")
            return JSONResponse(
                {"error": "You've reached today's AI limit. Try again tomorrow." if mine
                 else "The AI assistant is paused for now. Everything else still works."},
                status_code=429 if mine else 503,
            )
        return await _bedrock_answer(body, candidate, session)
    key = os.getenv("THESYS_API_KEY")
    if not key:
        return JSONResponse({"error": NOT_CONFIGURED}, status_code=503)
    check_rate_limit(f"openui_assistant:{candidate.id}", limit=30, window_seconds=3600)
    try:
        system = _system_prompt(body.surface, body.context_id)
    except RuntimeError as exc:
        log.error("openui spec missing: %s", exc)
        return JSONResponse({"error": "The AI assistant isn't configured on this server yet."}, status_code=503)

    payload = {
        "model": os.getenv("OPENUI_MODEL", "google/gemini-3.6-flash-free"),
        "stream": True,
        "messages": [{"role": "system", "content": system}, *[m.model_dump() for m in body.messages]],
        "user": str(candidate.id),
    }
    client = httpx.AsyncClient(timeout=httpx.Timeout(60.0, connect=10.0))
    request = client.build_request(
        "POST", GATEWAY_URL, json=payload, headers={"Authorization": f"Bearer {key}"}
    )
    upstream = await client.send(request, stream=True)
    if upstream.status_code >= 400:
        # A refused request fails before streaming: return Gateway's message as is (it names the limit and the fix).
        raw = await upstream.aread()
        await upstream.aclose()
        await client.aclose()
        try:
            err = json.loads(raw).get("error") or {}
            message = err.get("message") if isinstance(err, dict) else str(err)
        except ValueError:
            message = None
        return JSONResponse({"error": message or f"AI request failed ({upstream.status_code})."}, status_code=upstream.status_code)

    async def text_stream() -> AsyncIterator[str]:
        try:
            async for line in upstream.aiter_lines():
                if not line.startswith("data: "):
                    continue
                data = line[6:].strip()
                if data == "[DONE]":
                    break
                try:
                    chunk = json.loads(data)
                except ValueError:
                    continue
                if isinstance(chunk.get("error"), dict):
                    log.warning("openui gateway refused mid-stream: %s", chunk["error"].get("type"))
                    yield _error_answer(str(chunk["error"].get("message") or "The AI service stopped."))
                    break
                delta = ((chunk.get("choices") or [{}])[0].get("delta") or {}).get("content")
                if delta:
                    yield delta
        finally:
            await upstream.aclose()
            await client.aclose()

    return StreamingResponse(text_stream(), media_type="text/plain; charset=utf-8", headers={"Cache-Control": "no-store"})

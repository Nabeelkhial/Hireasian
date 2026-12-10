"""Bedrock path of POST /ui/assistant: message shaping, streaming, and errors that stay calm."""

import asyncio
from types import SimpleNamespace

from botocore.exceptions import ClientError

from app.api.v1 import openui


class FakeStream(list):
    closed = False

    def close(self):
        self.closed = True


def _drain(response) -> str:
    async def run():
        return "".join([c if isinstance(c, str) else c.decode() async for c in response.body_iterator])

    return asyncio.run(run())


def _call(monkeypatch, converse):
    monkeypatch.setattr(openui, "_bedrock", lambda: SimpleNamespace(converse_stream=converse))
    monkeypatch.setattr(openui, "_direct_prompt", lambda: "PROMPT")
    body = openui.AssistantIn(messages=[{"role": "user", "content": "hi"}])
    return asyncio.run(openui._bedrock_answer(body, SimpleNamespace(id="c1")))


def test_converse_messages_start_with_user_and_alternate():
    turns = [openui.ChatTurn(role=r, content=c) for r, c in
             [("assistant", "x"), ("user", "a"), ("user", "b"), ("assistant", "c")]]
    assert openui._converse_messages(turns) == [
        {"role": "user", "content": [{"text": "a\n\nb"}]},
        {"role": "assistant", "content": [{"text": "c"}]},
    ]


def test_streams_text_and_sends_full_prompt(monkeypatch):
    stream = FakeStream([
        {"messageStart": {"role": "assistant"}},
        {"contentBlockDelta": {"delta": {"text": "root = "}}},
        {"contentBlockDelta": {"delta": {"text": "Answer([])"}}},
        {"messageStop": {}},
    ])
    seen = {}

    def converse(**kw):
        seen.update(kw)
        return {"stream": stream}

    resp = _call(monkeypatch, converse)
    assert _drain(resp) == "root = Answer([])"
    assert stream.closed
    assert seen["system"][0]["text"].startswith("PROMPT\n\n" + openui.BASE_RULES)


def test_mid_stream_error_renders_error_card(monkeypatch):
    stream = FakeStream([{"contentBlockDelta": {"delta": {"text": "root"}}}, {"throttlingException": {"message": "slow"}}])
    text = _drain(_call(monkeypatch, lambda **kw: {"stream": stream}))
    assert 'Empty("error"' in text and "slow" not in text


def test_refusal_hides_aws_detail(monkeypatch):
    def converse(**kw):
        raise ClientError({"Error": {"Code": "AccessDeniedException", "Message": "arn:aws:iam::123 denied"}}, "ConverseStream")

    resp = _call(monkeypatch, converse)
    assert resp.status_code == 502 and b"arn:aws" not in resp.body

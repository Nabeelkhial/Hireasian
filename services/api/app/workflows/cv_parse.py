from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field

from app.modules.ai_gateway import complete
from app.platform.workflow import register_workflow
from app.services.resume_parse import extract_text_from_bytes, parse_resume_text


class CvParseFact(BaseModel):
    kind: str
    value: str
    source: str
    confirmed: bool = False
    evidence: str = ""


class CvParseOut(BaseModel):
    facts: list[CvParseFact] = Field(default_factory=list)
    text: str = ""


def _handler(payload: dict[str, Any]) -> dict[str, Any]:
    filename = str(payload.get("filename") or "resume.txt")
    data: bytes = payload["data"]
    text = extract_text_from_bytes(filename, data)
    facts = parse_resume_text(text)
    return {
        "text": text,
        "facts": [
            {
                "kind": f.kind,
                "value": f.value,
                "source": f.source,
                "confirmed": f.confirmed,
                "evidence": f.evidence,
            }
            for f in facts
        ],
        "_fallback": {
            "text": text,
            "facts": [
                {
                    "kind": f.kind,
                    "value": f.value,
                    "source": f.source,
                    "confirmed": f.confirmed,
                    "evidence": f.evidence,
                }
                for f in facts
            ],
        },
    }


def cv_parse_workflow(input: dict[str, Any]) -> CvParseOut:
    candidate_id = str(input.get("candidate_id") or "")
    # Heuristic parse first; gateway meters and validates schema (LLM swap later).
    raw = _handler(input)

    def llm_like(_inp: dict[str, Any]) -> dict[str, Any]:
        return {"text": raw["text"], "facts": raw["facts"]}

    return complete(
        "cv_parse",
        CvParseOut,
        {"_fallback": {"text": raw["text"], "facts": raw["facts"]}},
        candidate_id=candidate_id or None,
        handler=llm_like,
    )


register_workflow("cv.parse", cv_parse_workflow)

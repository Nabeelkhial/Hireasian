from __future__ import annotations

from typing import Any

TEMPLATES: dict[str, dict[str, Any]] = {
    "classic": {
        "id": "classic",
        "label": "Classic professional",
        "description": "Summary, experience, education, and skills — works for most roles.",
        "emphasis": ["summary", "experience", "education", "skills"],
        "prompts": {
            "summary": "Two or three sentences on what you do and the outcomes you drive.",
            "experience": "Role, company, dates, and 2–4 bullets of what you shipped.",
            "education": "School, degree, and year.",
            "skills": "Tools and strengths employers should see first.",
        },
    },
    "product": {
        "id": "product",
        "label": "Product / PM",
        "description": "Impact bullets, roadmaps, and stakeholder work for product roles.",
        "emphasis": ["summary", "experience", "skills", "projects"],
        "prompts": {
            "summary": "Product focus, domains, and the scale you’ve owned.",
            "experience": "Role outcomes with metrics where you have them — never invent numbers.",
            "skills": "Discovery, delivery, and domain skills.",
            "projects": "A launch or initiative with your part in it.",
        },
    },
    "engineering": {
        "id": "engineering",
        "label": "Engineering",
        "description": "Stack, systems, and projects for software engineers.",
        "emphasis": ["summary", "experience", "skills", "projects"],
        "prompts": {
            "summary": "Languages, systems, and the problems you like to solve.",
            "experience": "Role, stack, and what you built or operated.",
            "skills": "Languages, frameworks, and infrastructure.",
            "projects": "A system or open-source piece you’re proud of.",
        },
    },
    "creative": {
        "id": "creative",
        "label": "Design / creative",
        "description": "Portfolio links, tools, and case highlights for design roles.",
        "emphasis": ["summary", "experience", "skills", "projects"],
        "prompts": {
            "summary": "Craft focus and the kinds of products you’ve shaped.",
            "experience": "Role, company, and design outcomes.",
            "skills": "Tools and methods (Figma, research, motion, …).",
            "projects": "Case study title plus a short outcome and portfolio URL if you have one.",
        },
    },
}


def list_templates() -> list[dict[str, Any]]:
    return [dict(t) for t in TEMPLATES.values()]


def get_template(template_id: str) -> dict[str, Any] | None:
    return TEMPLATES.get(template_id)

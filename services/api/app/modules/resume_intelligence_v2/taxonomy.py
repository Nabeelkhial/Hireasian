"""OpenJobClaw-native skill taxonomy seed + mapping contracts.

ESCO / O*NET: adapter fields present; no runtime API; no dataset import in Step 3.
Attribution strings reserved for when packs are loaded.
"""

from __future__ import annotations

from typing import Any

from app.modules.resume_intelligence_v2.versions import (
    TAXONOMY_ESCO_VERSION,
    TAXONOMY_ONET_VERSION,
    TAXONOMY_PACK_VERSION,
)

# Canonical skills: id -> record
# relation kinds between skills: equivalent | related | transferable
_SEED: dict[str, dict[str, Any]] = {
    "ha_skill_python": {
        "name": "Python",
        "category": "programming",
        "aliases": ["python3", "py"],
        "equivalents": [],
        "related": ["ha_skill_fastapi", "ha_skill_django"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_javascript": {
        "name": "JavaScript",
        "category": "programming",
        "aliases": ["js", "ecmascript"],
        "equivalents": [],
        "related": ["ha_skill_react", "ha_skill_typescript"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_typescript": {
        "name": "TypeScript",
        "category": "programming",
        "aliases": ["ts"],
        "equivalents": [],
        "related": ["ha_skill_javascript"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_react": {
        "name": "React",
        "category": "frontend",
        "aliases": ["react.js", "reactjs", "react js"],
        "equivalents": [],  # aliases cover React.js equivalence
        "related": ["ha_skill_javascript"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_sql": {
        "name": "SQL",
        "category": "data",
        "aliases": ["structured query language"],
        "equivalents": [],
        "related": ["ha_skill_postgresql", "ha_skill_data_analysis"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_postgresql": {
        "name": "PostgreSQL",
        "category": "data",
        "aliases": ["postgres", "psql"],
        "equivalents": [],
        "related": ["ha_skill_sql"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_fastapi": {
        "name": "FastAPI",
        "category": "backend",
        "aliases": ["fast api"],
        "equivalents": [],
        "related": ["ha_skill_python"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_django": {
        "name": "Django",
        "category": "backend",
        "aliases": [],
        "equivalents": [],
        "related": ["ha_skill_python"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_figma": {
        "name": "Figma",
        "category": "design",
        "aliases": [],
        "equivalents": [],
        "related": ["ha_skill_product_design"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_product_design": {
        "name": "Product design",
        "category": "design",
        "aliases": ["ux design", "ui design"],
        "equivalents": [],
        "related": ["ha_skill_figma"],
        "transferable_to": ["ha_skill_product_management"],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_product_management": {
        "name": "Product management",
        "category": "product",
        "aliases": ["product manager", "pm"],
        "equivalents": [],
        "related": ["ha_skill_product_ownership", "ha_skill_roadmaps"],
        "transferable_to": ["ha_skill_product_operations"],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_product_ownership": {
        "name": "Product ownership",
        "category": "product",
        "aliases": ["product owner"],
        "equivalents": [],
        "related": ["ha_skill_product_management"],  # overlapping, not identical
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_product_operations": {
        "name": "Product operations",
        "category": "operations",
        "aliases": ["product ops"],
        "equivalents": [],
        "related": ["ha_skill_customer_success"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_roadmaps": {
        "name": "Roadmaps",
        "category": "product",
        "aliases": ["product roadmap", "roadmapping"],
        "equivalents": [],
        "related": ["ha_skill_product_management"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_ab_testing": {
        "name": "A/B testing",
        "category": "analytics",
        "aliases": ["ab testing", "a/b", "split testing"],
        "equivalents": [],
        "related": ["ha_skill_data_analysis"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_data_analysis": {
        "name": "Data analysis",
        "category": "analytics",
        "aliases": ["data analytics", "analytical skills"],
        "equivalents": [],
        "related": ["ha_skill_sql", "ha_skill_financial_analysis"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_financial_analysis": {
        "name": "Financial analysis",
        "category": "finance",
        "aliases": [],
        "equivalents": [],
        "related": ["ha_skill_financial_modelling"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_financial_modelling": {
        "name": "Financial modelling",
        "category": "finance",
        "aliases": ["financial modeling"],
        "equivalents": [],
        "related": ["ha_skill_financial_analysis"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_stakeholder_management": {
        "name": "Stakeholder management",
        "category": "soft",
        "aliases": ["stakeholder", "stakeholders"],
        "equivalents": [],
        "related": ["ha_skill_product_management"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_customer_success": {
        "name": "Customer success",
        "category": "customer",
        "aliases": ["cs", "customer onboarding"],
        "equivalents": [],
        "related": [],
        "transferable_to": ["ha_skill_product_operations"],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_sales": {
        "name": "Sales",
        "category": "sales",
        "aliases": ["b2b sales", "account executive"],
        "equivalents": [],
        "related": [],
        "transferable_to": ["ha_skill_customer_success"],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_project_management": {
        "name": "Project management",
        "category": "operations",
        "aliases": ["project manager", "pmp"],
        "equivalents": [],
        "related": ["ha_skill_roadmaps"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_notion": {
        "name": "Notion",
        "category": "tools",
        "aliases": [],
        "equivalents": [],
        "related": [],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_apis": {
        "name": "APIs",
        "category": "backend",
        "aliases": ["api", "rest api", "restful"],
        "equivalents": [],
        "related": ["ha_skill_fastapi", "ha_skill_python"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_payments": {
        "name": "Payments",
        "category": "domain",
        "aliases": ["fintech payments", "payment systems"],
        "equivalents": [],
        "related": [],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_crm": {
        "name": "CRM",
        "category": "tools",
        "aliases": ["customer relationship management", "salesforce"],
        "equivalents": [],
        "related": ["ha_skill_customer_success"],
        "transferable_to": ["ha_skill_product_operations"],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_excel": {
        "name": "Excel",
        "category": "tools",
        "aliases": ["microsoft excel", "spreadsheets"],
        "equivalents": [],
        "related": ["ha_skill_data_analysis"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_marketing": {
        "name": "Marketing",
        "category": "marketing",
        "aliases": ["growth marketing", "digital marketing"],
        "equivalents": [],
        "related": ["ha_skill_ab_testing"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    # --- Step 4 occupational seed expansion (native only; no ESCO/O*NET import) ---
    "ha_skill_java": {
        "name": "Java",
        "category": "programming",
        "aliases": [],
        "equivalents": [],
        "related": ["ha_skill_python"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_rust": {
        "name": "Rust",
        "category": "programming",
        "aliases": [],
        "equivalents": [],
        "related": [],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_kubernetes": {
        "name": "Kubernetes",
        "category": "devops",
        "aliases": ["k8s"],
        "equivalents": [],
        "related": ["ha_skill_docker"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_docker": {
        "name": "Docker",
        "category": "devops",
        "aliases": [],
        "equivalents": [],
        "related": ["ha_skill_kubernetes"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_cybersecurity": {
        "name": "Cybersecurity",
        "category": "security",
        "aliases": ["cyber security", "information security", "infosec"],
        "equivalents": [],
        "related": [],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_recruiting": {
        "name": "Recruiting",
        "category": "hr",
        "aliases": ["talent acquisition", "recruitment"],
        "equivalents": [],
        "related": ["ha_skill_hr"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_hr": {
        "name": "Human resources",
        "category": "hr",
        "aliases": ["hr", "people operations", "people ops"],
        "equivalents": [],
        "related": ["ha_skill_recruiting"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_accounting": {
        "name": "Accounting",
        "category": "finance",
        "aliases": ["bookkeeping"],
        "equivalents": [],
        "related": ["ha_skill_financial_analysis", "ha_skill_excel"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_supply_chain": {
        "name": "Supply chain",
        "category": "operations",
        "aliases": ["supply chain management", "logistics"],
        "equivalents": [],
        "related": ["ha_skill_project_management"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_customer_support": {
        "name": "Customer support",
        "category": "customer",
        "aliases": ["customer service", "helpdesk", "help desk", "support agent"],
        "equivalents": [],
        "related": ["ha_skill_customer_success"],
        "transferable_to": ["ha_skill_customer_success"],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_business_development": {
        "name": "Business development",
        "category": "sales",
        "aliases": ["bizdev", "bd"],
        "equivalents": [],
        "related": ["ha_skill_sales"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
    "ha_skill_copywriting": {
        "name": "Copywriting",
        "category": "marketing",
        "aliases": ["copy writing"],
        "equivalents": [],
        "related": ["ha_skill_marketing"],
        "transferable_to": [],
        "external": {"esco": None, "onet": None},
    },
}


def taxonomy_meta() -> dict[str, Any]:
    return {
        "taxonomy_pack_version": TAXONOMY_PACK_VERSION,
        "esco_version": TAXONOMY_ESCO_VERSION,
        "onet_version": TAXONOMY_ONET_VERSION,
        "attribution": {
            "hireasian_native": "OpenJobClaw canonical skill pack (native).",
            "esco": (
                "This service uses the ESCO classification of the European Commission."
                if TAXONOMY_ESCO_VERSION
                else None
            ),
            "onet": (
                "Includes information from the O*NET Database by USDOL/ETA under CC BY 4.0."
                if TAXONOMY_ONET_VERSION
                else None
            ),
            "note": "ESCO/O*NET datasets not imported — contracts only (Step 4 native seed expansion).",
        },
        "skill_count": len(_SEED),
    }


def all_skills() -> dict[str, dict[str, Any]]:
    return _SEED


def get_skill(skill_id: str) -> dict[str, Any] | None:
    return _SEED.get(skill_id)


def mint_unmapped_id(display: str) -> str:
    """Stable first-class id for skills not in the seed pack."""
    import hashlib
    import re

    slug = re.sub(r"[^a-z0-9]+", "_", display.strip().lower()).strip("_")[:48] or "skill"
    digest = hashlib.sha256(display.strip().lower().encode()).hexdigest()[:8]
    return f"ha_skill_unmapped_{slug}_{digest}"

"""Native occupation + pathway seed for CPI (no ESCO/O*NET import).

Occupation IDs use ``ha_occ_*``. Pathways are illustrative deterministic edges,
not guaranteed career outcomes.
"""

from __future__ import annotations

from typing import Any

from app.modules.career_potential.versions import OCCUPATION_PACK_VERSION

# title_patterns: lowercase substrings matched against role/title facts
# family: occupational family for eval grouping
# mandatory_skills / preferred_skills: ha_skill_* from RI taxonomy
# seniority_band: junior | mid | senior | lead | manager | specialist

_OCCUPATIONS: dict[str, dict[str, Any]] = {
    "ha_occ_software_engineer": {
        "name": "Software Engineer",
        "family": "engineering",
        "seniority_band": "mid",
        "title_patterns": ["software engineer", "software developer", "backend engineer", "fullstack", "full stack", "application developer"],
        "mandatory_skills": ["ha_skill_python", "ha_skill_java", "ha_skill_javascript", "ha_skill_typescript", "ha_skill_react"],
        "preferred_skills": ["ha_skill_sql", "ha_skill_docker", "ha_skill_kubernetes"],
        "any_of_mandatory": True,
    },
    "ha_occ_senior_software_engineer": {
        "name": "Senior Software Engineer",
        "family": "engineering",
        "seniority_band": "senior",
        "title_patterns": ["senior software", "senior engineer", "sr. software", "staff engineer"],
        "mandatory_skills": ["ha_skill_python", "ha_skill_java", "ha_skill_typescript"],
        "preferred_skills": ["ha_skill_kubernetes", "ha_skill_apis", "ha_skill_stakeholder_management"],
        "any_of_mandatory": True,
        "needs_seniority_evidence": True,
    },
    "ha_occ_technical_product_manager": {
        "name": "Technical Product Manager",
        "family": "product",
        "seniority_band": "mid",
        "title_patterns": ["technical product manager", "technical pm"],
        "mandatory_skills": ["ha_skill_product_management", "ha_skill_stakeholder_management"],
        "preferred_skills": ["ha_skill_python", "ha_skill_sql", "ha_skill_project_management"],
        "any_of_mandatory": False,
    },
    "ha_occ_product_manager": {
        "name": "Product Manager",
        "family": "product",
        "seniority_band": "mid",
        "title_patterns": ["product manager", "product owner", " pm "],
        "mandatory_skills": ["ha_skill_product_management"],
        "preferred_skills": ["ha_skill_stakeholder_management", "ha_skill_ab_testing", "ha_skill_sql"],
        "any_of_mandatory": False,
    },
    "ha_occ_senior_product_manager": {
        "name": "Senior Product Manager",
        "family": "product",
        "seniority_band": "senior",
        "title_patterns": ["senior product manager", "senior pm", "lead product"],
        "mandatory_skills": ["ha_skill_product_management", "ha_skill_stakeholder_management"],
        "preferred_skills": ["ha_skill_roadmaps", "ha_skill_stakeholder_management"],
        "any_of_mandatory": False,
        "needs_seniority_evidence": True,
    },
    "ha_occ_business_analyst": {
        "name": "Business Analyst",
        "family": "analytics",
        "seniority_band": "mid",
        "title_patterns": ["business analyst", "business analysis"],
        "mandatory_skills": ["ha_skill_data_analysis", "ha_skill_excel"],
        "preferred_skills": ["ha_skill_sql", "ha_skill_stakeholder_management"],
        "any_of_mandatory": True,
    },
    "ha_occ_data_analyst": {
        "name": "Data Analyst",
        "family": "analytics",
        "seniority_band": "mid",
        "title_patterns": ["data analyst", "analytics analyst"],
        "mandatory_skills": ["ha_skill_sql", "ha_skill_data_analysis"],
        "preferred_skills": ["ha_skill_excel", "ha_skill_python"],
        "any_of_mandatory": False,
    },
    "ha_occ_project_manager": {
        "name": "Project Manager",
        "family": "project",
        "seniority_band": "mid",
        "title_patterns": ["project manager", "project lead"],
        "mandatory_skills": ["ha_skill_project_management"],
        "preferred_skills": ["ha_skill_roadmaps", "ha_skill_stakeholder_management"],
        "any_of_mandatory": False,
    },
    "ha_occ_program_manager": {
        "name": "Program Manager",
        "family": "project",
        "seniority_band": "senior",
        "title_patterns": ["program manager", "programme manager"],
        "mandatory_skills": ["ha_skill_project_management", "ha_skill_stakeholder_management"],
        "preferred_skills": ["ha_skill_roadmaps", "ha_skill_financial_analysis"],
        "any_of_mandatory": False,
        "needs_seniority_evidence": True,
    },
    "ha_occ_accountant": {
        "name": "Accountant",
        "family": "finance",
        "seniority_band": "mid",
        "title_patterns": ["accountant", "accounting associate"],
        "mandatory_skills": ["ha_skill_accounting"],
        "preferred_skills": ["ha_skill_excel", "ha_skill_financial_analysis"],
        "any_of_mandatory": False,
    },
    "ha_occ_financial_analyst": {
        "name": "Financial Analyst",
        "family": "finance",
        "seniority_band": "mid",
        "title_patterns": ["financial analyst", "finance analyst"],
        "mandatory_skills": ["ha_skill_financial_analysis", "ha_skill_excel"],
        "preferred_skills": ["ha_skill_accounting", "ha_skill_financial_modelling"],
        "any_of_mandatory": False,
    },
    "ha_occ_finance_manager": {
        "name": "Finance Manager",
        "family": "finance",
        "seniority_band": "manager",
        "title_patterns": ["finance manager", "accounting manager"],
        "mandatory_skills": ["ha_skill_accounting", "ha_skill_financial_analysis"],
        "preferred_skills": ["ha_skill_financial_modelling", "ha_skill_stakeholder_management"],
        "any_of_mandatory": False,
        "needs_leadership_evidence": True,
    },
    "ha_occ_sales_executive": {
        "name": "Sales Executive",
        "family": "sales",
        "seniority_band": "mid",
        "title_patterns": ["sales executive", "account executive", "sales associate"],
        "mandatory_skills": ["ha_skill_sales"],
        "preferred_skills": ["ha_skill_crm", "ha_skill_business_development"],
        "any_of_mandatory": False,
    },
    "ha_occ_sales_manager": {
        "name": "Sales Manager",
        "family": "sales",
        "seniority_band": "manager",
        "title_patterns": ["sales manager", "sales lead"],
        "mandatory_skills": ["ha_skill_sales", "ha_skill_stakeholder_management"],
        "preferred_skills": ["ha_skill_crm", "ha_skill_business_development"],
        "any_of_mandatory": False,
        "needs_leadership_evidence": True,
    },
    "ha_occ_account_manager": {
        "name": "Account Manager",
        "family": "sales",
        "seniority_band": "mid",
        "title_patterns": ["account manager", "client manager"],
        "mandatory_skills": ["ha_skill_customer_success", "ha_skill_crm"],
        "preferred_skills": ["ha_skill_sales", "ha_skill_stakeholder_management"],
        "any_of_mandatory": True,
    },
    "ha_occ_customer_success": {
        "name": "Customer Success Specialist",
        "family": "customer",
        "seniority_band": "mid",
        "title_patterns": ["customer success", "cs manager", "customer success manager"],
        "mandatory_skills": ["ha_skill_customer_success"],
        "preferred_skills": ["ha_skill_crm", "ha_skill_stakeholder_management"],
        "any_of_mandatory": False,
    },
    "ha_occ_customer_support": {
        "name": "Customer Support Specialist",
        "family": "customer",
        "seniority_band": "junior",
        "title_patterns": ["customer support", "customer service", "support agent", "helpdesk"],
        "mandatory_skills": ["ha_skill_customer_support"],
        "preferred_skills": ["ha_skill_crm", "ha_skill_customer_success"],
        "any_of_mandatory": False,
    },
    "ha_occ_marketing_specialist": {
        "name": "Marketing Specialist",
        "family": "marketing",
        "seniority_band": "mid",
        "title_patterns": ["marketing specialist", "marketing executive", "digital marketer"],
        "mandatory_skills": ["ha_skill_marketing"],
        "preferred_skills": ["ha_skill_copywriting", "ha_skill_ab_testing"],
        "any_of_mandatory": False,
    },
    "ha_occ_hr_specialist": {
        "name": "HR Specialist",
        "family": "hr",
        "seniority_band": "mid",
        "title_patterns": ["hr specialist", "human resources", "people operations", "hr generalist"],
        "mandatory_skills": ["ha_skill_hr"],
        "preferred_skills": ["ha_skill_recruiting"],
        "any_of_mandatory": False,
    },
    "ha_occ_recruiter": {
        "name": "Recruiter",
        "family": "hr",
        "seniority_band": "mid",
        "title_patterns": ["recruiter", "talent acquisition"],
        "mandatory_skills": ["ha_skill_recruiting"],
        "preferred_skills": ["ha_skill_hr", "ha_skill_stakeholder_management"],
        "any_of_mandatory": False,
    },
    "ha_occ_operations_specialist": {
        "name": "Operations Specialist",
        "family": "operations",
        "seniority_band": "mid",
        "title_patterns": ["operations specialist", "operations coordinator", "ops specialist"],
        "mandatory_skills": ["ha_skill_project_management", "ha_skill_excel"],
        "preferred_skills": ["ha_skill_data_analysis", "ha_skill_supply_chain"],
        "any_of_mandatory": True,
    },
    "ha_occ_supply_chain_specialist": {
        "name": "Supply Chain Specialist",
        "family": "operations",
        "seniority_band": "mid",
        "title_patterns": ["supply chain", "logistics coordinator", "logistics specialist"],
        "mandatory_skills": ["ha_skill_supply_chain"],
        "preferred_skills": ["ha_skill_excel", "ha_skill_project_management"],
        "any_of_mandatory": False,
    },
    "ha_occ_ux_designer": {
        "name": "UX Designer",
        "family": "design",
        "seniority_band": "mid",
        "title_patterns": ["ux designer", "product designer", "ui/ux", "ui designer"],
        "mandatory_skills": ["ha_skill_figma", "ha_skill_product_design"],
        "preferred_skills": ["ha_skill_product_management"],
        "any_of_mandatory": True,
    },
    "ha_occ_cybersecurity_analyst": {
        "name": "Cybersecurity Analyst",
        "family": "security",
        "seniority_band": "mid",
        "title_patterns": ["cybersecurity", "security analyst", "infosec"],
        "mandatory_skills": ["ha_skill_cybersecurity"],
        "preferred_skills": ["ha_skill_python", "ha_skill_kubernetes"],
        "any_of_mandatory": False,
    },
    "ha_occ_teacher": {
        "name": "Teacher / Educator",
        "family": "education",
        "seniority_band": "mid",
        "title_patterns": ["teacher", "educator", "instructor", "lecturer"],
        "mandatory_skills": [],
        "preferred_skills": ["ha_skill_stakeholder_management"],
        "any_of_mandatory": True,
        "transferable_capabilities": ["facilitation", "curriculum_design", "assessment"],
    },
    "ha_occ_learning_development": {
        "name": "Learning & Development Specialist",
        "family": "education",
        "seniority_band": "mid",
        "title_patterns": ["learning and development", "l&d", "learning development", "training specialist"],
        "mandatory_skills": ["ha_skill_hr"],
        "preferred_skills": ["ha_skill_stakeholder_management", "ha_skill_project_management"],
        "any_of_mandatory": True,
    },
    "ha_occ_technical_consultant": {
        "name": "Technical Consultant",
        "family": "consulting",
        "seniority_band": "mid",
        "title_patterns": ["technical consultant", "solutions consultant", "implementation consultant"],
        "mandatory_skills": ["ha_skill_stakeholder_management"],
        "preferred_skills": ["ha_skill_python", "ha_skill_project_management"],
        "any_of_mandatory": False,
    },
    "ha_occ_healthcare_admin": {
        "name": "Healthcare Administrator",
        "family": "healthcare",
        "seniority_band": "mid",
        "title_patterns": ["healthcare administrator", "clinic manager", "hospital administrator", "medical office"],
        "mandatory_skills": ["ha_skill_project_management"],
        "preferred_skills": ["ha_skill_excel", "ha_skill_stakeholder_management"],
        "any_of_mandatory": True,
    },
    "ha_occ_devops_engineer": {
        "name": "DevOps Engineer",
        "family": "engineering",
        "seniority_band": "mid",
        "title_patterns": ["devops", "site reliability", "sre ", "platform engineer"],
        "mandatory_skills": ["ha_skill_docker", "ha_skill_kubernetes"],
        "preferred_skills": ["ha_skill_python", "ha_skill_apis"],
        "any_of_mandatory": True,
    },
}

# pathway_id -> definition
# from_occupation_ids empty = match by family / current detection
_PATHWAYS: list[dict[str, Any]] = [
    # Vertical
    {
        "pathway_id": "pw_se_to_sse",
        "kind": "vertical",
        "from_occupation_ids": ["ha_occ_software_engineer"],
        "to_occupation_id": "ha_occ_senior_software_engineer",
        "why_template": "Common vertical progression within software engineering when ownership and technical depth are evidenced.",
    },
    {
        "pathway_id": "pw_pm_to_spm",
        "kind": "vertical",
        "from_occupation_ids": ["ha_occ_product_manager"],
        "to_occupation_id": "ha_occ_senior_product_manager",
        "why_template": "Vertical product progression when roadmap ownership and cross-functional leadership appear in evidence.",
    },
    {
        "pathway_id": "pw_acct_to_fin_mgr",
        "kind": "vertical",
        "from_occupation_ids": ["ha_occ_accountant"],
        "to_occupation_id": "ha_occ_finance_manager",
        "why_template": "Accounting backgrounds often progress into finance management when leadership and forecasting evidence exist.",
    },
    {
        "pathway_id": "pw_sales_to_mgr",
        "kind": "vertical",
        "from_occupation_ids": ["ha_occ_sales_executive"],
        "to_occupation_id": "ha_occ_sales_manager",
        "why_template": "Sales executives may progress to management when coaching and team outcomes are demonstrated.",
    },
    {
        "pathway_id": "pw_pjm_to_pgm",
        "kind": "vertical",
        "from_occupation_ids": ["ha_occ_project_manager"],
        "to_occupation_id": "ha_occ_program_manager",
        "why_template": "Project managers may move into program roles when multi-workstream coordination is evidenced.",
    },
    # Adjacent
    {
        "pathway_id": "pw_se_to_tpm",
        "kind": "adjacent",
        "from_occupation_ids": ["ha_occ_software_engineer", "ha_occ_senior_software_engineer"],
        "to_occupation_id": "ha_occ_technical_product_manager",
        "why_template": "Engineering experience can transfer into technical product roles when stakeholder and discovery skills are present or developable.",
    },
    {
        "pathway_id": "pw_ba_to_pm",
        "kind": "adjacent",
        "from_occupation_ids": ["ha_occ_business_analyst"],
        "to_occupation_id": "ha_occ_product_manager",
        "why_template": "Business analysis often adjoins product management via requirements and stakeholder work.",
    },
    {
        "pathway_id": "pw_acct_to_fa",
        "kind": "adjacent",
        "from_occupation_ids": ["ha_occ_accountant"],
        "to_occupation_id": "ha_occ_financial_analyst",
        "why_template": "Accounting foundations transfer toward financial analysis when modelling and Excel/SQL evidence exist.",
    },
    {
        "pathway_id": "pw_cs_to_am",
        "kind": "adjacent",
        "from_occupation_ids": ["ha_occ_customer_success", "ha_occ_customer_support"],
        "to_occupation_id": "ha_occ_account_manager",
        "why_template": "Customer-facing success/support experience transfers toward account management.",
    },
    {
        "pathway_id": "pw_ops_to_ba",
        "kind": "adjacent",
        "from_occupation_ids": ["ha_occ_operations_specialist"],
        "to_occupation_id": "ha_occ_business_analyst",
        "why_template": "Operations roles often build process and data habits useful in business analysis.",
    },
    {
        "pathway_id": "pw_support_to_cs",
        "kind": "adjacent",
        "from_occupation_ids": ["ha_occ_customer_support"],
        "to_occupation_id": "ha_occ_customer_success",
        "why_template": "Support experience can expand into customer success with retention and account ownership evidence.",
    },
    {
        "pathway_id": "pw_hr_to_recruit",
        "kind": "adjacent",
        "from_occupation_ids": ["ha_occ_hr_specialist"],
        "to_occupation_id": "ha_occ_recruiter",
        "why_template": "HR generalist experience adjoins recruiting when sourcing and hiring process work is present.",
    },
    {
        "pathway_id": "pw_se_to_devops",
        "kind": "adjacent",
        "from_occupation_ids": ["ha_occ_software_engineer"],
        "to_occupation_id": "ha_occ_devops_engineer",
        "why_template": "Software engineers with infrastructure tooling evidence may pursue DevOps/platform paths.",
    },
    {
        "pathway_id": "pw_da_from_ba",
        "kind": "adjacent",
        "from_occupation_ids": ["ha_occ_business_analyst"],
        "to_occupation_id": "ha_occ_data_analyst",
        "why_template": "Analysts with SQL and quantitative evidence may specialise in data analysis.",
    },
    # Cross-domain
    {
        "pathway_id": "pw_teacher_to_ld",
        "kind": "cross_domain",
        "from_occupation_ids": ["ha_occ_teacher"],
        "to_occupation_id": "ha_occ_learning_development",
        "why_template": "Teaching skills (facilitation, curriculum) transfer into L&D with workplace program evidence.",
    },
    {
        "pathway_id": "pw_eng_to_consult",
        "kind": "cross_domain",
        "from_occupation_ids": ["ha_occ_software_engineer", "ha_occ_senior_software_engineer", "ha_occ_devops_engineer"],
        "to_occupation_id": "ha_occ_technical_consultant",
        "why_template": "Engineering depth can support technical consulting when client communication is evidenced.",
    },
    {
        "pathway_id": "pw_ops_to_supply",
        "kind": "cross_domain",
        "from_occupation_ids": ["ha_occ_operations_specialist"],
        "to_occupation_id": "ha_occ_supply_chain_specialist",
        "why_template": "Operations experience may transfer into supply chain when logistics exposure exists.",
    },
    {
        "pathway_id": "pw_mkt_from_copy",
        "kind": "adjacent",
        "from_occupation_ids": [],  # skill-triggered
        "to_occupation_id": "ha_occ_marketing_specialist",
        "trigger_skills": ["ha_skill_copywriting", "ha_skill_marketing"],
        "why_template": "Marketing and copywriting evidence supports marketing specialist pathways.",
    },
    {
        "pathway_id": "pw_sec_from_eng",
        "kind": "adjacent",
        "from_occupation_ids": ["ha_occ_software_engineer", "ha_occ_devops_engineer"],
        "to_occupation_id": "ha_occ_cybersecurity_analyst",
        "why_template": "Engineering/DevOps backgrounds may move into security with infosec evidence — not automatic.",
    },
    {
        "pathway_id": "pw_design_from_pm",
        "kind": "cross_domain",
        "from_occupation_ids": ["ha_occ_product_manager"],
        "to_occupation_id": "ha_occ_ux_designer",
        "why_template": "Product managers with design tool and research evidence may explore UX pathways.",
    },
]


def occupation_pack_meta() -> dict[str, Any]:
    return {
        "occupation_pack_version": OCCUPATION_PACK_VERSION,
        "occupation_count": len(_OCCUPATIONS),
        "pathway_count": len(_PATHWAYS),
        "note": "OpenJobClaw native occupation seed — not ESCO/O*NET. Illustrative pathways only.",
        "attribution": {
            "hireasian_native": "OpenJobClaw canonical occupation pack (native).",
            "esco": None,
            "onet": None,
        },
    }


def all_occupations() -> dict[str, dict[str, Any]]:
    return _OCCUPATIONS


def get_occupation(occ_id: str) -> dict[str, Any] | None:
    return _OCCUPATIONS.get(occ_id)


def all_pathways() -> list[dict[str, Any]]:
    return list(_PATHWAYS)


def get_pathway(pathway_id: str) -> dict[str, Any] | None:
    for p in _PATHWAYS:
        if p["pathway_id"] == pathway_id:
            return p
    return None

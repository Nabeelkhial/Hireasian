"""Pinned algorithm / ruleset versions for Resume Intelligence V2."""

ENGINE_VERSION = "ri-v2.1.2"  # Step 5.5: confirmed reviews clear needs_review queue
RULESET_VERSION = "rq-2.0.0"  # retained — calibration did not justify weight changes
EVIDENCE_VERSION = "evidence-2.1.1"  # Step 5.5: token-boundary match (no api∈FastAPI)
CHRONO_VERSION = "chrono-2.0.0"
TAXONOMY_PACK_VERSION = "tax-ha-native-2026.12.02.s4"
# External packs not imported yet — adapters ready, mappings optional/empty.
TAXONOMY_ESCO_VERSION = None  # pin "1.2.1" when lawfully imported
TAXONOMY_ONET_VERSION = None  # pin "31.0" when lawfully imported

PARSER_COMPAT = "parser-1.x-compatible"  # analyzes existing resume_facts; does not replace parser

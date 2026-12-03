# Career Pathway Engine (`cpi-pathways-1.0.0`)

Deterministic edges over the native occupation pack `occ-ha-native-2026.12.02.s7`.

## Pathway kinds

| Kind | Meaning |
| --- | --- |
| `vertical` | Same family, higher band (e.g. Engineer → Senior Engineer) |
| `adjacent` | Neighbouring occupation with shared skills |
| `cross_domain` | Larger shift (e.g. Teacher → L&D) |

## Relevance rules

A pathway is surfaced only if:

1. Current role title matches a `from_occupation` pattern, **or**
2. Related occupation hinted from demonstrated skills, **or**
3. Trigger skills present (skill-triggered pathways), **or**
4. Exploratory target skill overlap when no occupation is matched

Keyword similarity alone is never enough — requirements are mapped via RI taxonomy IDs.

## Output per pathway

- Why relevant (template + basis tags)
- Supporting skills / experiences
- Missing or unverified requirements
- Transferable capabilities
- Readiness block
- Development recommendations
- `guarantee: false` always

## Non-goals

- Guaranteed transitions
- Ranking by university prestige
- ESCO/O*NET adjacency graphs (blocked licensing)

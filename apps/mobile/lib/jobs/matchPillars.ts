/**
 * Three-pillar breakdown of the match-1.0 payload: skills matched / skills
 * missing / logistics. Uses only fields the API returned — nothing is invented.
 */

export type MatchDimensionLike = {
  key: string;
  label: string;
  score: number | null;
  note: string;
  available: boolean;
};

export type MatchPayloadLike = {
  dimensions?: MatchDimensionLike[];
  skills_matched?: string[];
  skills_missing?: string[];
};

export type MatchPillars = {
  matched: string[];
  missing: string[];
  logistics: MatchDimensionLike[];
  /** False when the payload has nothing for any pillar. */
  hasData: boolean;
};

const NON_LOGISTICS_KEYS = new Set([
  "required_skills",
  "preferred_skills",
  "skills",
  "experience",
  "seniority",
]);

function uniq(list: string[] | undefined, max: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list ?? []) {
    const name = raw?.trim();
    if (!name) continue;
    const k = name.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(name);
    if (out.length >= max) break;
  }
  return out;
}

export function buildMatchPillars(match: MatchPayloadLike | null | undefined): MatchPillars {
  if (!match) return { matched: [], missing: [], logistics: [], hasData: false };
  const matched = uniq(match.skills_matched, 12);
  const matchedKeys = new Set(matched.map((s) => s.toLowerCase()));
  const missing = uniq(match.skills_missing, 12).filter((s) => !matchedKeys.has(s.toLowerCase()));
  const logistics = (match.dimensions ?? []).filter((d) => !NON_LOGISTICS_KEYS.has(d.key));
  return {
    matched,
    missing,
    logistics,
    hasData: matched.length > 0 || missing.length > 0 || logistics.length > 0,
  };
}

/** Route params for a missing-skill tap. */
export function resumeAnalysisFocusParams(jobId: string, skill: string) {
  return { id: jobId, focus: skill };
}

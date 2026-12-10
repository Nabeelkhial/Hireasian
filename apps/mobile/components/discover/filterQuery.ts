// Pure filter state -> /api/v1/jobs query. No RN imports so vitest can run it.

export type DiscoverFilterState = {
  q: string;
  country_code: string;
  city: string;
  workplace_type: string;
  employment_type: string;
  seniority: string;
  salary_min: string;
  salary_currency: string;
  posted_within: string; // days as a string, "" = any
  industry: string;
  skills: string;
  company: string;
  sort: string;
};

export const EMPTY_FILTERS: DiscoverFilterState = {
  q: "",
  country_code: "",
  city: "",
  workplace_type: "",
  employment_type: "",
  seniority: "",
  salary_min: "",
  salary_currency: "",
  posted_within: "",
  industry: "",
  skills: "",
  company: "",
  sort: "recent",
};

const DAY = 86_400_000;

export function filtersToQuery(f: DiscoverFilterState, opts: { limit?: number; now?: number } = {}): string {
  const p = new URLSearchParams();
  p.set("exclude_swiped", "true");
  p.set("limit", String(opts.limit ?? 40));
  p.set("sort", f.sort || "recent");
  const put = (k: string, v: string, upper = false) => {
    const t = v.trim();
    if (t) p.set(k, upper ? t.toUpperCase() : t);
  };
  put("q", f.q);
  put("country_code", f.country_code, true);
  put("city", f.city);
  put("workplace_type", f.workplace_type);
  put("employment_type", f.employment_type);
  put("seniority", f.seniority);
  put("salary_min", f.salary_min);
  put("salary_currency", f.salary_currency, true);
  put("industry", f.industry);
  put("skills", f.skills);
  put("company", f.company);
  const days = Number(f.posted_within);
  if (days > 0) {
    // Whole UTC day, so the count doesn't tick down every second while the sheet is open.
    const since = new Date((opts.now ?? Date.now()) - days * DAY);
    since.setUTCHours(0, 0, 0, 0);
    p.set("posted_after", since.toISOString());
  }
  return p.toString();
}

export function countActiveFilters(f: DiscoverFilterState): number {
  return Object.entries(f).filter(([k, v]) => k !== "sort" && String(v).trim()).length;
}

export type ResumePreset = { label: string; patch: Partial<DiscoverFilterState> };
type Me = { profile?: { country_code?: string; skills?: unknown } | null; suggested_country_code?: string | null };

/** One-tap filters from what the resume already says, so nobody types their own country or skills. */
export function resumePresets(me: Me | null | undefined): ResumePreset[] {
  const out: ResumePreset[] = [{ label: "Remote", patch: { workplace_type: "remote" } }];
  const cc = (me?.profile?.country_code || me?.suggested_country_code || "").toUpperCase();
  if (/^[A-Z]{2}$/.test(cc)) out.push({ label: `In ${cc}`, patch: { country_code: cc } });
  const skills = Array.isArray(me?.profile?.skills)
    ? (me!.profile!.skills as unknown[]).filter((x): x is string => typeof x === "string" && x.trim() !== "").slice(0, 3)
    : [];
  if (skills.length) out.push({ label: "My top skills", patch: { skills: skills.join(",") } });
  return out;
}

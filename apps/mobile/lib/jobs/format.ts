/**
 * Human labels for job fields. Every helper returns null when the data isn't there,
 * so screens hide the chip/row instead of printing "unknown".
 */
type JobLike = {
  location?: string | null;
  country_code?: string | null;
  workplace_type?: string | null;
  remote_scope?: string | null;
  salary_min?: number | null;
  salary_max?: number | null;
  salary_currency?: string | null;
  salary_period?: string | null;
};

export function workplaceLabel(job: JobLike): string | null {
  if (job.workplace_type === "remote") {
    if (job.remote_scope === "worldwide") return "Remote · Worldwide";
    if (job.remote_scope === "country_restricted") return "Remote · Limited countries";
    return "Remote";
  }
  if (job.workplace_type === "hybrid") return "Hybrid";
  if (job.workplace_type === "onsite") return "Onsite";
  return null;
}

export function locationLabel(job: JobLike): string | null {
  return job.location?.trim() || job.country_code || null;
}

const ENUM_OVERRIDES: Record<string, string> = { mid: "Mid-level", intern: "Internship" };

/** FULL_TIME → "Full-time", senior → "Senior". */
export function humanEnum(v: string | null | undefined): string | null {
  if (!v) return null;
  const key = v.toLowerCase();
  if (ENUM_OVERRIDES[key]) return ENUM_OVERRIDES[key];
  const s = key.replace(/_/g, "-");
  return s[0].toUpperCase() + s.slice(1);
}

const SYMBOL: Record<string, string> = { USD: "$", EUR: "€", GBP: "£", JPY: "¥", INR: "₹", SGD: "S$", AUD: "A$", CAD: "C$" };
const PERIOD: Record<string, string> = { YEAR: "/yr", MONTH: "/mo", HOUR: "/hr" };

function compact(n: number): string {
  if (n < 1000) return String(Math.round(n));
  const k = Math.round(n / 100) / 10; // one decimal, trimmed: 65500 → 65.5K
  return `${k}K`;
}

/** 120000–150000 USD YEAR → "$120K–150K/yr". Null when no salary (most jobs). */
export function salaryLabel(job: JobLike): string | null {
  const { salary_min: lo, salary_max: hi } = job;
  if (lo == null && hi == null) return null;
  const cur = (job.salary_currency || "").toUpperCase();
  const sym = SYMBOL[cur] ?? (cur ? `${cur} ` : "");
  const range = lo != null && hi != null && lo !== hi ? `${compact(lo)}–${compact(hi)}` : compact((lo ?? hi) as number);
  return `${sym}${range}${PERIOD[(job.salary_period || "").toUpperCase()] ?? ""}`;
}

/** "Today", "3d", "2w", "4mo". Null when undated. */
export function postedAge(iso: string | null | undefined, now = Date.now()): string | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  const days = Math.floor((now - t) / 86_400_000);
  if (days < 1) return "Today";
  if (days < 14) return `${days}d`;
  if (days < 60) return `${Math.floor(days / 7)}w`;
  return `${Math.floor(days / 30)}mo`;
}

/** "Sales · Berlin · 3d" — joins whatever parts exist. */
export function joinMeta(...parts: (string | null | undefined)[]): string {
  return parts.filter(Boolean).join(" · ");
}

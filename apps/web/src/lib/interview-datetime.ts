export const COMMON_IANA_TIMEZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Toronto",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Karachi",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Asia/Shanghai",
  "Australia/Sydney",
] as const;

function wallClockInZone(ms: number, timeZone: string) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = Object.fromEntries(
    fmt.formatToParts(new Date(ms)).map((p) => [p.type, p.value]),
  );
  let hour = Number(parts.hour);
  if (hour === 24) hour = 0;
  return {
    y: Number(parts.year),
    mo: Number(parts.month),
    d: Number(parts.day),
    h: hour,
    mi: Number(parts.minute),
  };
}

function wallCmp(
  a: ReturnType<typeof wallClockInZone>,
  b: ReturnType<typeof wallClockInZone>,
): number {
  if (a.y !== b.y) return a.y - b.y;
  if (a.mo !== b.mo) return a.mo - b.mo;
  if (a.d !== b.d) return a.d - b.d;
  if (a.h !== b.h) return a.h - b.h;
  return a.mi - b.mi;
}

export function zonedLocalToUtcIso(local: string, timeZone: string): string {
  const m = local.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!m) throw new Error("Invalid date and time");
  const target = {
    y: Number(m[1]),
    mo: Number(m[2]),
    d: Number(m[3]),
    h: Number(m[4]),
    mi: Number(m[5]),
  };
  let lo = Date.UTC(target.y, target.mo - 1, target.d, target.h, target.mi) - 36 * 3_600_000;
  let hi = lo + 72 * 3_600_000;
  while (hi - lo > 60_000) {
    const mid = Math.floor((lo + hi) / 2);
    const w = wallClockInZone(mid, timeZone);
    if (wallCmp(w, target) < 0) lo = mid + 1;
    else hi = mid;
  }
  return new Date(hi).toISOString();
}

export function isoToDatetimeLocalInput(iso: string, timeZone: string): string {
  const w = wallClockInZone(new Date(iso).getTime(), timeZone);
  return `${String(w.y).padStart(4, "0")}-${String(w.mo).padStart(2, "0")}-${String(w.d).padStart(2, "0")}T${String(w.h).padStart(2, "0")}:${String(w.mi).padStart(2, "0")}`;
}

export function addMinutesToLocalInput(local: string, minutes: number): string {
  const m = local.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!m) return local;
  const base = new Date(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4]),
    Number(m[5]),
  );
  base.setMinutes(base.getMinutes() + minutes);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${base.getFullYear()}-${pad(base.getMonth() + 1)}-${pad(base.getDate())}T${pad(base.getHours())}:${pad(base.getMinutes())}`;
}

export function formatInterviewWhen(
  iso: string | null | undefined,
  tz: string,
  endIso?: string | null,
): string {
  if (!iso) return "—";
  const startOpts: Intl.DateTimeFormatOptions = {
    timeZone: tz,
    dateStyle: "medium",
    timeStyle: "short",
  };
  const start = new Intl.DateTimeFormat(undefined, startOpts).format(new Date(iso));
  if (endIso) {
    const end = new Intl.DateTimeFormat(undefined, {
      timeZone: tz,
      timeStyle: "short",
    }).format(new Date(endIso));
    return `${start} – ${end} (${tz})`;
  }
  return `${start} (${tz})`;
}

export function parseParticipantField(raw: string): { email: string; name?: string }[] {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((part) => {
      const match = part.match(/^(.+?)\s*<([^>]+)>$/);
      if (match) return { name: match[1].trim(), email: match[2].trim() };
      return { email: part };
    });
}
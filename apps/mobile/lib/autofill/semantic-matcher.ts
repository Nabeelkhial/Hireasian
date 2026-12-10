import { normalizeScreeningQuestion, screeningQuestionHash } from "./normalize-question";
import type {
  FieldAssignment,
  ScannedField,
  ScreeningAnswer,
  VerifiedFacts,
} from "./types";

const PASSWORD_TYPES = new Set(["password"]);
const SKIP_TYPES = new Set(["hidden", "submit", "button", "image", "file", "reset"]);

const EEO_PATTERNS =
  /\b(race|ethnicity|gender|sex|veteran|disability|lgbtq|sexual orientation|hispanic|latino|demographic)\b/i;

const CAPTCHA_PATTERNS =
  /\b(recaptcha|hcaptcha|turnstile|arkose|captcha|challenge)\b/i;

type FactRule = {
  keys: (keyof VerifiedFacts)[];
  patterns: RegExp[];
};

const FACT_RULES: FactRule[] = [
  {
    keys: ["first_name"],
    patterns: [
      /\bfirst\s*name\b/i,
      /\bgiven[- ]?name\b/i,
      /\bforename\b/i,
      /^fname$/i,
    ],
  },
  {
    keys: ["last_name"],
    patterns: [
      /\blast\s*name\b/i,
      /\bfamily[- ]?name\b/i,
      /\bsurname\b/i,
      /^lname$/i,
    ],
  },
  {
    keys: ["full_name"],
    patterns: [/\bfull\s*name\b/i, /\byour\s*name\b/i, /^name$/i],
  },
  {
    keys: ["email"],
    patterns: [/\bemail\b/i, /\be-mail\b/i],
  },
  {
    keys: ["phone"],
    patterns: [/\bphone\b/i, /\bmobile\b/i, /\btel\b/i, /\bcellphone\b/i],
  },
  {
    keys: ["linkedin_url"],
    patterns: [/\blinkedin\b/i],
  },
  {
    keys: ["portfolio_url"],
    patterns: [/\bportfolio\b/i, /\bpersonal\s*website\b/i, /\bwebsite\b/i],
  },
  {
    keys: ["github_url"],
    patterns: [/\bgithub\b/i],
  },
  {
    keys: ["location_city"],
    patterns: [/\bcity\b/i, /\blocation\b/i],
  },
  {
    keys: ["location_country"],
    patterns: [/\bcountry\b/i],
  },
  {
    keys: ["current_title"],
    patterns: [/\bcurrent\s*title\b/i, /\bjob\s*title\b/i, /\bheadline\b/i],
  },
  {
    keys: ["years_experience"],
    patterns: [
      /\byears?\s*(of\s*)?experience\b/i,
      /\bhow\s*many\s*years\b/i,
    ],
  },
  {
    keys: ["work_authorization"],
    patterns: [
      /\bauthorized\s*to\s*work\b/i,
      /\blegally\s*authorized\b/i,
      /\bright\s*to\s*work\b/i,
      /\bwork\s*authorization\b/i,
      /\bwork\s*permit\b/i,
    ],
  },
  {
    keys: ["visa_sponsorship_needed"],
    patterns: [
      /\bvisa\s*sponsorship\b/i,
      /\brequire\s*sponsorship\b/i,
      /\bneed\s*sponsorship\b/i,
    ],
  },
  {
    keys: ["notice_period"],
    patterns: [/\bnotice\s*period\b/i, /\bnotice\s*required\b/i],
  },
  {
    keys: ["salary_expectation"],
    patterns: [
      /\bsalary\b/i,
      /\bcompensation\b/i,
      /\bexpected\s*pay\b/i,
      /\bpay\s*expectation\b/i,
    ],
  },
];

function factValue(
  facts: VerifiedFacts,
  key: keyof VerifiedFacts,
): string | null {
  const raw = facts[key];
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "boolean") return raw ? "Yes" : "No";
  const text = String(raw).trim();
  return text || null;
}

function matchFactKey(label: string): keyof VerifiedFacts | null {
  const normalized = normalizeScreeningQuestion(label);
  for (const rule of FACT_RULES) {
    for (const pattern of rule.patterns) {
      if (pattern.test(label) || pattern.test(normalized)) {
        return rule.keys[0] ?? null;
      }
    }
  }
  return null;
}

export function isExcludedField(field: ScannedField): {
  excluded: boolean;
  reason?: "password" | "hidden" | "control" | "captcha" | "eeo";
} {
  const t = (field.inputType || "").toLowerCase();
  const label = field.label || "";
  if (PASSWORD_TYPES.has(t)) return { excluded: true, reason: "password" };
  if (SKIP_TYPES.has(t)) return { excluded: true, reason: "control" };
  if (CAPTCHA_PATTERNS.test(label) || CAPTCHA_PATTERNS.test(t)) {
    return { excluded: true, reason: "captcha" };
  }
  if (EEO_PATTERNS.test(label)) return { excluded: true, reason: "eeo" };
  return { excluded: false };
}

export async function matchFields(args: {
  fields: ScannedField[];
  verifiedFacts: VerifiedFacts;
  screeningAnswers: ScreeningAnswer[];
}): Promise<FieldAssignment[]> {
  const { fields, verifiedFacts, screeningAnswers } = args;
  const byHash = new Map(
    screeningAnswers.map((a) => [a.normalized_question_hash, a]),
  );
  const out: FieldAssignment[] = [];

  for (const field of fields) {
    const skip = isExcludedField(field);
    if (skip.excluded) {
      out.push({
        fieldId: field.fieldId,
        label: field.label,
        inputType: field.inputType,
        value: null,
        options: field.options,
        status: skip.reason === "eeo" ? "manual_only" : "skipped",
      });
      continue;
    }

    const factKey = matchFactKey(field.label);
    if (factKey) {
      const value = factValue(verifiedFacts, factKey);
      if (value) {
        out.push({
          fieldId: field.fieldId,
          label: field.label,
          inputType: field.inputType,
          value,
          options: field.options,
          status: "ready",
          factKey,
        });
        continue;
      }
      // Known sensitive / RTW-style facts without a verified value → never invent.
      out.push({
        fieldId: field.fieldId,
        label: field.label,
        inputType: field.inputType,
        value: null,
        options: field.options,
        status: "needs_user_input",
        factKey,
      });
      continue;
    }

    const { hash } = await screeningQuestionHash(field.label);
    const cached = byHash.get(hash);
    if (cached?.answer_value && cached.source === "ai_draft") {
      out.push({
        fieldId: field.fieldId,
        label: field.label,
        inputType: field.inputType,
        value: null,
        options: field.options,
        status: "needs_user_input",
        answerId: cached.id,
        aiDraft: cached.answer_value,
      });
      continue;
    }
    if (cached?.answer_value) {
      out.push({
        fieldId: field.fieldId,
        label: field.label,
        inputType: field.inputType,
        value: cached.answer_value,
        options: field.options,
        status: "ready",
        answerId: cached.id,
      });
      continue;
    }

    out.push({
      fieldId: field.fieldId,
      label: field.label,
      inputType: field.inputType,
      value: null,
      options: field.options,
      status: "needs_user_input",
    });
  }

  return out;
}

export function assignmentsReadyToFill(
  assignments: FieldAssignment[],
): FieldAssignment[] {
  return assignments.filter((a) => a.status === "ready" && a.value != null);
}

export function assignmentsNeedingInput(
  assignments: FieldAssignment[],
): FieldAssignment[] {
  return assignments.filter((a) => a.status === "needs_user_input");
}

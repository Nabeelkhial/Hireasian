import { describe, expect, it } from "vitest";
import { screeningQuestionHash } from "./normalize-question";
import {
  isExcludedField,
  matchFields,
} from "./semantic-matcher";
import type { ScannedField, ScreeningAnswer, VerifiedFacts } from "./types";

const emptyFacts = (): VerifiedFacts => ({
  full_name: null,
  first_name: null,
  last_name: null,
  email: null,
  phone: null,
  location_city: null,
  location_country: null,
  linkedin_url: null,
  portfolio_url: null,
  github_url: null,
  current_title: null,
  years_experience: null,
  work_authorization: null,
  visa_sponsorship_needed: null,
  notice_period: null,
  salary_expectation: null,
});

function field(partial: Partial<ScannedField> & Pick<ScannedField, "label">): ScannedField {
  return {
    fieldId: partial.fieldId ?? "ha-1",
    tagName: partial.tagName ?? "input",
    inputType: partial.inputType ?? "text",
    label: partial.label,
    currentValue: partial.currentValue ?? "",
    required: partial.required ?? false,
    options: partial.options ?? [],
  };
}

describe("semantic-matcher", () => {
  it("never fills an unapproved AI draft; offers it for review instead", async () => {
    const { hash } = await screeningQuestionHash("Why this role?");
    const result = await matchFields({
      fields: [field({ fieldId: "q", label: "Why this role?" })],
      verifiedFacts: emptyFacts(),
      screeningAnswers: [{
        id: "d1", normalized_question_hash: hash, normalized_question_text: "why this role",
        raw_question_label: "Why this role?", answer_value: "I build Python services.",
        answer_type: "text", source: "ai_draft",
      }],
    });
    expect(result[0]).toMatchObject({ status: "needs_user_input", value: null, aiDraft: "I build Python services." });
  });

  it("maps contact labels to verified facts and cached screening answers", async () => {
    const facts = emptyFacts();
    facts.first_name = "Ada";
    facts.email = "ada@example.com";
    const { hash } = await screeningQuestionHash("Preferred start date");
    const answers: ScreeningAnswer[] = [
      {
        id: "ans-1",
        normalized_question_hash: hash,
        normalized_question_text: "preferred start date",
        raw_question_label: "Preferred start date",
        answer_value: "Immediately",
        answer_type: "text",
        source: "user_verified",
      },
    ];
    const result = await matchFields({
      fields: [
        field({ fieldId: "f1", label: "First name *" }),
        field({ fieldId: "f2", label: "Email Address" }),
        field({ fieldId: "f3", label: "Preferred start date?" }),
      ],
      verifiedFacts: facts,
      screeningAnswers: answers,
    });
    expect(result.find((r) => r.fieldId === "f1")?.value).toBe("Ada");
    expect(result.find((r) => r.fieldId === "f2")?.status).toBe("ready");
    expect(result.find((r) => r.fieldId === "f3")?.value).toBe("Immediately");
  });

  it("never fabricates unanswered RTW / visa sponsorship", async () => {
    const result = await matchFields({
      fields: [
        field({ fieldId: "rtw", label: "Are you authorized to work in the US?" }),
        field({ fieldId: "visa", label: "Will you require visa sponsorship?" }),
      ],
      verifiedFacts: emptyFacts(),
      screeningAnswers: [],
    });
    expect(result.every((r) => r.status === "needs_user_input")).toBe(true);
    expect(result.every((r) => r.value == null)).toBe(true);
  });

  it("excludes password, hidden, EEO, and CAPTCHA fields", () => {
    expect(isExcludedField(field({ label: "Password", inputType: "password" })).excluded).toBe(
      true,
    );
    expect(isExcludedField(field({ label: "x", inputType: "hidden" })).excluded).toBe(true);
    expect(isExcludedField(field({ label: "Gender (voluntary)", inputType: "text" })).reason).toBe(
      "eeo",
    );
    expect(isExcludedField(field({ label: "Complete the captcha", inputType: "text" })).reason).toBe(
      "captcha",
    );
  });
});

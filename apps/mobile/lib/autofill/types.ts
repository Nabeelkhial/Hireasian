export type AnswerType =
  | "text"
  | "number"
  | "boolean"
  | "single_select"
  | "multi_select";

export type VerifiedFacts = {
  full_name: string | null;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  location_city: string | null;
  location_country: string | null;
  linkedin_url: string | null;
  portfolio_url: string | null;
  github_url: string | null;
  current_title: string | null;
  years_experience: string | null;
  work_authorization: string | null;
  visa_sponsorship_needed: boolean | null;
  notice_period: string | null;
  salary_expectation: string | null;
};

export type ScreeningAnswer = {
  id: string;
  normalized_question_hash: string;
  normalized_question_text: string;
  raw_question_label: string;
  answer_value: string;
  answer_type: AnswerType | string;
  source: string;
};

export type ScannedField = {
  fieldId: string;
  tagName: string;
  inputType: string;
  label: string;
  currentValue: string;
  required: boolean;
  options: string[];
};

export type MatchStatus =
  | "ready"
  | "needs_user_input"
  | "manual_only"
  | "skipped"
  | "skipped_complex";

export type FieldAssignment = {
  fieldId: string;
  label: string;
  inputType: string;
  value: string | null;
  options: string[];
  status: MatchStatus;
  factKey?: keyof VerifiedFacts;
  answerId?: string;
  /** An AI draft the candidate hasn't approved yet: shown for review, never filled on its own. */
  aiDraft?: string;
};

export type ScanResultMessage = {
  type: "SCAN_FIELDS_RESULT";
  fields: ScannedField[];
  captchaDetected: boolean;
  confirmationDetected: boolean;
  confirmationText?: string;
};

export type FillResultMessage = {
  type: "FILL_FIELDS_RESULT";
  filled: number;
  skipped: number;
  needsInput: number;
  errors: string[];
};

export type AutofillContext = {
  verified_facts: VerifiedFacts;
  screening_answers: ScreeningAnswer[];
  tailored_resume: {
    id: string;
    status: string;
    label: string;
    summary_snippet: string | null;
    preview_path?: string;
    download_path?: string;
  } | null;
};

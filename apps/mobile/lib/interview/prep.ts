/**
 * Interview Intelligence (ii-1.0.0) — prep plan and text mock sessions.
 */

import { ApiError, apiGet, apiPost } from "@/lib/api";

export type StarDimension = {
  score: number;
  label: string;
};

export type StarEvaluation = {
  engine_version?: string;
  overall_score?: number;
  unsupported_claim?: boolean;
  flags?: string[];
  dimensions?: {
    structure?: StarDimension;
    specific_numbers?: StarDimension;
    length?: StarDimension;
  };
  disclaimer?: string;
};

export type MockQuestion = {
  question_id: string;
  kind?: string;
  skill_grounding?: string | null;
  text: string;
};

export type StorySeed = {
  anchor_id: string;
  kind: string;
  text: string;
};

export type InterviewPrepPlan = {
  engine_version: string;
  job_id: string;
  job_title?: string;
  company_name?: string;
  question_count: number;
  questions: MockQuestion[];
  story_seeds?: StorySeed[];
  disclaimer?: string;
};

export type MockSession = {
  session_id: string;
  job_id: string;
  status: string;
  current_index: number;
  question_count: number;
  current_question?: MockQuestion | null;
  story_seeds?: StorySeed[];
  job_title?: string;
  company_name?: string;
  disclaimer?: string;
  answers?: Array<{
    answer_id: string;
    question_id: string;
    question_index: number;
    evaluation?: StarEvaluation;
  }>;
  last_evaluation?: StarEvaluation;
};

type Envelope<T> = { data: T };

export function userFacingInterviewError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401 || err.status === 403) {
      return "Sign in again to practice mock interviews.";
    }
    if (err.status === 402) {
      return "Subscribe to unlock mock interview practice.";
    }
    if (err.status === 422) {
      if (err.message && err.message.length < 200 && !err.message.startsWith("HTTP ")) {
        return err.message;
      }
      return "Add and confirm your resume before mock interview practice.";
    }
    if (err.status === 404) {
      return "Job or session not found.";
    }
    if (err.status >= 500) {
      return "Mock interview is unavailable right now. Try again shortly.";
    }
    if (err.message && err.message.length < 160 && !err.message.startsWith("HTTP ")) {
      return err.message;
    }
  }
  if (err instanceof TypeError) {
    return "Network issue. Check your connection and try again.";
  }
  return "Something went wrong with mock interview.";
}

export async function fetchInterviewPlan(jobId: string): Promise<InterviewPrepPlan> {
  const body = await apiPost<Envelope<InterviewPrepPlan>>(
    `/api/v1/jobs/${jobId}/interview-prep/plan`,
    {},
  );
  return body.data;
}

export async function createMockSession(jobId: string): Promise<MockSession> {
  const body = await apiPost<Envelope<MockSession>>("/api/v1/interview-mock/sessions", {
    job_id: jobId,
  });
  return body.data;
}

export async function submitMockAnswer(
  sessionId: string,
  questionId: string,
  answerText: string,
): Promise<MockSession> {
  const body = await apiPost<Envelope<MockSession>>(
    `/api/v1/interview-mock/sessions/${sessionId}/answers`,
    { question_id: questionId, answer_text: answerText },
  );
  return body.data;
}

export async function getMockSession(sessionId: string): Promise<MockSession> {
  const body = await apiGet<Envelope<MockSession>>(`/api/v1/interview-mock/sessions/${sessionId}`);
  return body.data;
}

export function barWidth(score: number | undefined): string {
  const s = Math.max(0, Math.min(1, score ?? 0));
  return `${Math.round(s * 100)}%`;
}
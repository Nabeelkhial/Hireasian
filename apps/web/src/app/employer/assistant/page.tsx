"use client";

import { FormEvent, useEffect, useState } from "react";
import { PageHeader } from "@/components/employer/PageHeader";
import { Button } from "@/components/employer/ui/Button";
import { FieldLabel, Input, TextArea } from "@/components/employer/ui/Input";
import { ErrorState, LoadingBlock } from "@/components/employer/ui/DataStates";
import { useEmployerSession } from "@/components/employer/EmployerSessionProvider";
import { listJobs, runAssistant, EmployerApiError } from "@/lib/employer-api";

const TASKS = [
  { id: "jd_draft", label: "Draft job description" },
  { id: "shortlist", label: "Suggest shortlist order" },
  { id: "fit", label: "Explain fit (needs candidate ID)" },
  { id: "interview_questions", label: "Interview questions" },
  { id: "compare", label: "Compare candidates" },
  { id: "resume_summary", label: "Resume summary" },
];

export default function AssistantPage() {
  const { orgId } = useEmployerSession();
  const [task, setTask] = useState("jd_draft");
  const [jobId, setJobId] = useState("");
  const [candidateIds, setCandidateIds] = useState("");
  const [prompt, setPrompt] = useState("");
  const [jobs, setJobs] = useState<{ id: string; title: string }[]>([]);
  const [answer, setAnswer] = useState<string | null>(null);
  const [disclaimer, setDisclaimer] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    void listJobs(orgId).then((res) => setJobs(res.data.map((j) => ({ id: j.id, title: j.title }))));
  }, [orgId]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!orgId) return;
    setLoading(true);
    setError(null);
    setAnswer(null);
    try {
      const ids = candidateIds
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await runAssistant(
        {
          task,
          job_id: jobId || undefined,
          candidate_ids: ids.length ? ids : undefined,
          prompt: prompt || undefined,
        },
        orgId,
      );
      setAnswer(res.data.answer);
      setDisclaimer(res.data.disclaimer);
    } catch (err) {
      setError(err instanceof EmployerApiError ? err.detail : "Assistant request failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Assistant"
        subtitle="Advisory workspace — outputs are drafts for humans. No autonomous rejection."
      />
      <form
        id="employer-assistant-form"
        onSubmit={onSubmit}
        className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] p-4"
      >
        <FieldLabel htmlFor="task">Task</FieldLabel>
        <select
          id="task"
          className="min-h-[var(--size-touch)] rounded-[var(--radius-input)] border border-[color:var(--color-line)] px-3"
          value={task}
          onChange={(e) => setTask(e.target.value)}
        >
          {TASKS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
        <FieldLabel htmlFor="jobId">Job (when required)</FieldLabel>
        <select
          id="jobId"
          className="min-h-[var(--size-touch)] rounded-[var(--radius-input)] border border-[color:var(--color-line)] px-3"
          value={jobId}
          onChange={(e) => setJobId(e.target.value)}
        >
          <option value="">Select job</option>
          {jobs.map((j) => (
            <option key={j.id} value={j.id}>
              {j.title}
            </option>
          ))}
        </select>
        <FieldLabel htmlFor="candidates">Candidate IDs (comma-separated)</FieldLabel>
        <Input id="candidates" value={candidateIds} onChange={(e) => setCandidateIds(e.target.value)} />
        <FieldLabel htmlFor="prompt">Extra prompt</FieldLabel>
        <TextArea id="prompt" value={prompt} onChange={(e) => setPrompt(e.target.value)} />
        <Button type="submit" disabled={loading}>
          {loading ? "Running…" : "Run task"}
        </Button>
      </form>

      {loading ? <LoadingBlock label="Assistant is thinking…" /> : null}
      {error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setError(null);
            const form = document.getElementById("employer-assistant-form") as HTMLFormElement | null;
            form?.requestSubmit();
          }}
        />
      ) : null}

      {!loading && !error && !answer ? (
        <p className="text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">
          No assistant output yet. Choose a task and run it — results are advisory drafts only.
        </p>
      ) : null}

      {answer ? (
        <section className="rounded-[var(--radius-card)] border border-[color:var(--color-divider)] bg-[color:var(--color-surface)] p-4">
          <h2 className="text-[length:var(--fontSize-label)] font-semibold uppercase text-[color:var(--color-muted)]">
            Output
          </h2>
          <pre className="mt-3 whitespace-pre-wrap font-[family-name:var(--font-body)] text-[length:var(--fontSize-small)]">
            {answer}
          </pre>
          {disclaimer ? (
            <p className="mt-4 text-[length:var(--fontSize-label)] text-[color:var(--color-muted)]">
              {disclaimer}
            </p>
          ) : null}
        </section>
      ) : null}
    </>
  );
}
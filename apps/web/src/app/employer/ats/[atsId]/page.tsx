"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { PageHeader } from "@/components/employer/PageHeader";
import { Badge } from "@/components/employer/ui/Badge";
import { Button } from "@/components/employer/ui/Button";
import { FieldLabel, Input, TextArea } from "@/components/employer/ui/Input";
import { ErrorState, LoadingBlock } from "@/components/employer/ui/DataStates";
import { useEmployerSession } from "@/components/employer/EmployerSessionProvider";
import { ATS_STAGES, stageLabel } from "@/lib/employer-labels";
import {
  addAtsNote,
  cancelInterview,
  findAtsApplication,
  getAtsDetail,
  listAtsInterviews,
  previewAtsResume,
  scheduleInterview,
  setAtsTags,
  updateAtsStage,
  updateInterview,
  type AtsApplication,
  type Interview,
  type ParticipantConflictWarning,
  EmployerApiError,
} from "@/lib/employer-api";
import {
  COMMON_IANA_TIMEZONES,
  addMinutesToLocalInput,
  formatInterviewWhen,
  isoToDatetimeLocalInput,
  parseParticipantField,
  zonedLocalToUtcIso,
} from "@/lib/interview-datetime";

export default function AtsReviewPage() {
  const { atsId } = useParams<{ atsId: string }>();
  const { orgId } = useEmployerSession();
  const [app, setApp] = useState<AtsApplication | null>(null);
  const [jobTitle, setJobTitle] = useState("");
  const [jobId, setJobId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [stage, setStage] = useState("applied");
  const [history, setHistory] = useState<
    { from_stage: string | null; to_stage: string; note: string | null; created_at: string | null }[]
  >([]);
  const [resumePreview, setResumePreview] = useState<Record<string, unknown> | null>(null);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [interviewWarnings, setInterviewWarnings] = useState<ParticipantConflictWarning[]>([]);
  const [interviewBusy, setInterviewBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const defaultTz =
    typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC";
  const [scheduleForm, setScheduleForm] = useState({
    startLocal: "",
    endLocal: "",
    timezone: defaultTz,
    interview_type: "video",
    participants: "",
    notes: "",
  });
  const [editForm, setEditForm] = useState({
    startLocal: "",
    endLocal: "",
    timezone: "UTC",
    interview_type: "video",
    participants: "",
    notes: "",
  });

  async function load() {
    if (!orgId || !atsId) return;
    setLoading(true);
    try {
      try {
        const detail = await getAtsDetail(atsId, orgId);
        setApp(detail.data);
        setStage(detail.data.stage);
        setTagsText((detail.data.tags ?? []).join(", "));
        setHistory(detail.history ?? []);
        setJobId(detail.data.job_id);
        const found = await findAtsApplication(atsId, orgId);
        if (found) setJobTitle(found.job.title);
      } catch {
        const found = await findAtsApplication(atsId, orgId);
        if (!found) {
          setError("Application not found");
          setApp(null);
        } else {
          setApp(found.application);
          setJobTitle(found.job.title);
          setJobId(found.job.id);
          setStage(found.application.stage);
          setTagsText((found.application.tags ?? []).join(", "));
        }
      }
    } catch (e) {
      setError(e instanceof EmployerApiError ? e.detail : "Failed to load application");
    } finally {
      setLoading(false);
    }
  }

  async function loadInterviews() {
    if (!orgId || !atsId) return;
    try {
      const res = await listAtsInterviews(atsId, orgId);
      setInterviews(res.data);
    } catch {
      setInterviews([]);
    }
  }

  async function loadResume() {
    if (!orgId || !atsId) return;
    setResumeError(null);
    try {
      const res = await previewAtsResume(atsId, orgId);
      setResumePreview(res.data);
    } catch (e) {
      setResumePreview(null);
      setResumeError(e instanceof EmployerApiError ? e.detail : "Resume unavailable");
    }
  }

  useEffect(() => {
    void load();
    void loadInterviews();
  }, [orgId, atsId]);

  function participantsToField(parts: Interview["participants"]): string {
    return (parts ?? [])
      .map((p) => (p.name ? `${p.name} <${p.email}>` : p.email))
      .join(", ");
  }

  function beginEdit(iv: Interview) {
    setEditingId(iv.id);
    const tz = iv.timezone || "UTC";
    setEditForm({
      startLocal: iv.scheduled_at ? isoToDatetimeLocalInput(iv.scheduled_at, tz) : "",
      endLocal: iv.ends_at ? isoToDatetimeLocalInput(iv.ends_at, tz) : "",
      timezone: tz,
      interview_type: iv.interview_type,
      participants: participantsToField(iv.participants),
      notes: iv.notes ?? "",
    });
  }

  async function onScheduleInterview(e: FormEvent) {
    e.preventDefault();
    if (!orgId || !atsId) return;
    if (!scheduleForm.startLocal) {
      setError("Add a start date and time");
      return;
    }
    const endLocal =
      scheduleForm.endLocal || addMinutesToLocalInput(scheduleForm.startLocal, 45);
    try {
      const startIso = zonedLocalToUtcIso(scheduleForm.startLocal, scheduleForm.timezone);
      const endIso = zonedLocalToUtcIso(endLocal, scheduleForm.timezone);
      if (new Date(endIso) <= new Date(startIso)) {
        setError("End time must be after start time");
        return;
      }
    } catch {
      setError("Invalid date and time");
      return;
    }
    setInterviewBusy(true);
    setInterviewWarnings([]);
    try {
      const startIso = zonedLocalToUtcIso(scheduleForm.startLocal, scheduleForm.timezone);
      const endIso = zonedLocalToUtcIso(
        scheduleForm.endLocal || addMinutesToLocalInput(scheduleForm.startLocal, 45),
        scheduleForm.timezone,
      );
      const res = await scheduleInterview(
        atsId,
        {
          scheduled_at: startIso,
          ends_at: endIso,
          timezone: scheduleForm.timezone,
          interview_type: scheduleForm.interview_type,
          notes: scheduleForm.notes.trim() || null,
          participants: parseParticipantField(scheduleForm.participants),
        },
        orgId,
      );
      setInterviews((prev) => [res.data, ...prev]);
      if (res.warnings?.participant_conflicts?.length) {
        setInterviewWarnings(res.warnings.participant_conflicts);
      }
      setScheduleForm((f) => ({ ...f, startLocal: "", endLocal: "", notes: "", participants: "" }));
    } catch (err) {
      setError(err instanceof EmployerApiError ? err.detail : "Could not schedule interview");
    } finally {
      setInterviewBusy(false);
    }
  }

  async function onSaveInterviewEdit(e: FormEvent) {
    e.preventDefault();
    if (!orgId || !atsId || !editingId) return;
    if (!editForm.startLocal || !editForm.endLocal) {
      setError("Start and end are required");
      return;
    }
    try {
      const startIso = zonedLocalToUtcIso(editForm.startLocal, editForm.timezone);
      const endIso = zonedLocalToUtcIso(editForm.endLocal, editForm.timezone);
      if (new Date(endIso) <= new Date(startIso)) {
        setError("End time must be after start time");
        return;
      }
    } catch {
      setError("Invalid date and time");
      return;
    }
    setInterviewBusy(true);
    setInterviewWarnings([]);
    try {
      const startIso = zonedLocalToUtcIso(editForm.startLocal, editForm.timezone);
      const endIso = zonedLocalToUtcIso(editForm.endLocal, editForm.timezone);
      const res = await updateInterview(
        atsId,
        editingId,
        {
          scheduled_at: startIso,
          ends_at: endIso,
          timezone: editForm.timezone,
          interview_type: editForm.interview_type,
          notes: editForm.notes.trim() || null,
          participants: parseParticipantField(editForm.participants),
        },
        orgId,
      );
      setInterviews((prev) => prev.map((i) => (i.id === editingId ? res.data : i)));
      if (res.warnings?.participant_conflicts?.length) {
        setInterviewWarnings(res.warnings.participant_conflicts);
      }
      setEditingId(null);
    } catch (err) {
      setError(err instanceof EmployerApiError ? err.detail : "Could not update interview");
    } finally {
      setInterviewBusy(false);
    }
  }

  async function onCancelInterview(interviewId: string) {
    if (!orgId || !atsId) return;
    const ok = window.confirm("Cancel this interview? Candidates see an in-app notice — no calendar email is sent.");
    if (!ok) return;
    setInterviewBusy(true);
    try {
      const res = await cancelInterview(atsId, interviewId, orgId);
      setInterviews((prev) => prev.map((i) => (i.id === interviewId ? res.data : i)));
      if (editingId === interviewId) setEditingId(null);
    } catch (err) {
      setError(err instanceof EmployerApiError ? err.detail : "Could not cancel interview");
    } finally {
      setInterviewBusy(false);
    }
  }

  async function onStage(e: FormEvent) {
    e.preventDefault();
    if (!orgId || !atsId) return;
    try {
      const { data } = await updateAtsStage(atsId, stage, undefined, orgId);
      setApp(data);
    } catch (err) {
      setError(err instanceof EmployerApiError ? err.detail : "Stage update failed");
    }
  }

  async function onNote(e: FormEvent) {
    e.preventDefault();
    if (!orgId || !noteText.trim()) return;
    try {
      const { data } = await addAtsNote(atsId, noteText.trim(), orgId);
      setApp(data);
      setNoteText("");
    } catch (err) {
      setError(err instanceof EmployerApiError ? err.detail : "Could not add note");
    }
  }

  async function onTags(e: FormEvent) {
    e.preventDefault();
    if (!orgId) return;
    const tags = tagsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    try {
      const { data } = await setAtsTags(atsId, tags, orgId);
      setApp(data);
    } catch (err) {
      setError(err instanceof EmployerApiError ? err.detail : "Could not save tags");
    }
  }

  if (loading) return <LoadingBlock />;
  if (error && !app) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!app) return null;

  const fitScore =
    typeof app.fit_snapshot?.overall_score === "number" ? app.fit_snapshot.overall_score : null;
  const summary = app.candidate_summary;
  const contact = app.candidate;

  return (
    <>
      <PageHeader
        title="Candidate review"
        subtitle={jobTitle}
        action={
          jobId ? (
            <Link href={`/employer/jobs/${jobId}/pipeline`}>
              <Button variant="secondary">Back to pipeline</Button>
            </Link>
          ) : null
        }
      />

      <div className="flex flex-wrap gap-2">
        <Badge tone="jade">{stageLabel(app.stage)}</Badge>
        {fitScore !== null ? (
          <Badge tone="green">Fit {fitScore} — match score, not hire probability</Badge>
        ) : (
          <Badge>No fit score yet</Badge>
        )}
        <Badge tone={app.resume_unlocked ? "green" : "amber"}>
          Resume {app.resume_unlocked ? "unlocked" : "locked until candidate shares"}
        </Badge>
      </div>

      <section className="rounded-[var(--radius-card)] border border-[color:var(--color-divider)] bg-[color:var(--color-surface)] p-4">
        <h2 className="text-[length:var(--fontSize-label)] font-semibold uppercase text-[color:var(--color-muted)]">
          Profile summary
        </h2>
        {contact && app.resume_unlocked ? (
          <p className="mt-2 text-[length:var(--fontSize-body)]">
            {contact.first} {contact.last} · {contact.email} · Resume {contact.resume_status}
          </p>
        ) : summary ? (
          <ul className="mt-2 list-disc pl-5 text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">
            <li>Seniority: {summary.seniority ?? "—"}</li>
            <li>Skills: {(summary.skills ?? []).join(", ") || "—"}</li>
            <li>Roles: {(summary.roles ?? []).join(", ") || "—"}</li>
          </ul>
        ) : (
          <p className="mt-2 text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">
            Limited profile until resume is unlocked on apply.
          </p>
        )}
        {app.resume_unlocked ? (
          <div className="mt-3 flex flex-col gap-2">
            <Button type="button" variant="secondary" onClick={() => void loadResume()}>
              Preview resume (authorized)
            </Button>
            {resumeError ? (
              <p className="text-[length:var(--fontSize-small)] text-[color:var(--color-danger)]">
                {resumeError}
              </p>
            ) : null}
            {resumePreview ? (
              <pre className="max-h-64 overflow-auto rounded-[12px] bg-[color:var(--color-paper)] p-3 text-[12px] leading-relaxed text-[color:var(--color-muted)]">
                {JSON.stringify(resumePreview, null, 2)}
              </pre>
            ) : null}
          </div>
        ) : null}
      </section>

      {history.length ? (
        <section className="rounded-[var(--radius-card)] border border-[color:var(--color-divider)] bg-[color:var(--color-surface)] p-4">
          <h2 className="text-[length:var(--fontSize-label)] font-semibold uppercase text-[color:var(--color-muted)]">
            Stage history
          </h2>
          <ul className="mt-2 flex flex-col gap-2 text-[length:var(--fontSize-small)]">
            {history.map((h, i) => (
              <li key={`${h.to_stage}-${i}`}>
                {h.from_stage ?? "—"} → {stageLabel(h.to_stage)}
                {h.note ? ` · ${h.note}` : ""}
                {h.created_at ? (
                  <span className="text-[color:var(--color-muted)]"> · {h.created_at}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <form onSubmit={onStage} className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <FieldLabel htmlFor="stage">Stage</FieldLabel>
          <select
            id="stage"
            className="min-h-[var(--size-touch)] rounded-[var(--radius-input)] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] px-3"
            value={stage}
            onChange={(e) => setStage(e.target.value)}
          >
            {ATS_STAGES.map((s) => (
              <option key={s} value={s}>
                {stageLabel(s)}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit">Update stage</Button>
      </form>

      <form onSubmit={onNote} className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] p-4">
        <FieldLabel htmlFor="note">Team note</FieldLabel>
        <TextArea id="note" value={noteText} onChange={(e) => setNoteText(e.target.value)} />
        <Button type="submit" disabled={!noteText.trim()}>
          Add note
        </Button>
        {app.notes?.length ? (
          <ul className="flex flex-col gap-2 border-t border-[color:var(--color-divider)] pt-3">
            {[...app.notes].reverse().map((n) => (
              <li key={n.id} className="text-[length:var(--fontSize-small)]">
                <p>{n.text}</p>
                <p className="text-[length:var(--fontSize-label)] text-[color:var(--color-muted)]">
                  {n.at ? new Date(n.at).toLocaleString() : ""}
                </p>
              </li>
            ))}
          </ul>
        ) : null}
      </form>

      <form onSubmit={onTags} className="flex flex-col gap-3">
        <FieldLabel htmlFor="tags">Tags (comma-separated)</FieldLabel>
        <Input id="tags" value={tagsText} onChange={(e) => setTagsText(e.target.value)} />
        <Button type="submit" variant="secondary">
          Save tags
        </Button>
      </form>

      <section className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-[color:var(--color-divider)] bg-[color:var(--color-surface)] p-4">
        <div>
          <h2
            className="text-[length:var(--fontSize-lead)] font-semibold"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Interviews
          </h2>
          <p className="mt-1 text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">
            Stored in OpenJobClaw only. Calendar invitations are not emailed without a configured provider.
          </p>
        </div>

        {interviewWarnings.length > 0 ? (
          <div
            role="alert"
            className="rounded-[12px] bg-[color:var(--color-tint-amber)] px-3 py-2 text-[length:var(--fontSize-small)] text-[color:var(--color-on-tint-amber)]"
          >
            <p className="font-semibold">Participant schedule conflicts</p>
            <ul className="mt-1 list-disc pl-5">
              {interviewWarnings.map((w) => (
                <li key={`${w.interview_id}-${w.emails.join(",")}`}>
                  {w.emails.join(", ")} overlaps another interview
                  {w.scheduled_at ? ` at ${w.scheduled_at}` : ""}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {interviews.length === 0 ? (
          <p className="text-[length:var(--fontSize-small)] text-[color:var(--color-muted)]">No interviews yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {interviews.map((iv) => (
              <li
                key={iv.id}
                className="shrink-0 rounded-[12px] border border-[color:var(--color-line)] bg-[color:var(--color-paper)] p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge tone={iv.status === "scheduled" ? "jade" : iv.status === "cancelled" ? "amber" : undefined}>
                    {iv.status}
                  </Badge>
                  <Badge>{iv.interview_type}</Badge>
                </div>
                <p className="mt-2 text-[length:var(--fontSize-small)]">
                  {formatInterviewWhen(iv.scheduled_at, iv.timezone, iv.ends_at)}
                </p>
                {iv.notes ? (
                  <p className="mt-1 text-[length:var(--fontSize-label)] text-[color:var(--color-muted)]">{iv.notes}</p>
                ) : null}

                {editingId === iv.id && iv.status !== "cancelled" ? (
                  <form onSubmit={onSaveInterviewEdit} className="mt-3 flex flex-col gap-3 border-t border-[color:var(--color-divider)] pt-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <FieldLabel htmlFor={`edit-start-${iv.id}`}>Start</FieldLabel>
                        <Input
                          id={`edit-start-${iv.id}`}
                          type="datetime-local"
                          value={editForm.startLocal}
                          onChange={(e) => setEditForm((f) => ({ ...f, startLocal: e.target.value }))}
                          required
                        />
                      </div>
                      <div>
                        <FieldLabel htmlFor={`edit-end-${iv.id}`}>End</FieldLabel>
                        <Input
                          id={`edit-end-${iv.id}`}
                          type="datetime-local"
                          value={editForm.endLocal}
                          onChange={(e) => setEditForm((f) => ({ ...f, endLocal: e.target.value }))}
                          required
                        />
                      </div>
                    </div>
                    <FieldLabel htmlFor={`edit-tz-${iv.id}`}>Timezone</FieldLabel>
                    <select
                      id={`edit-tz-${iv.id}`}
                      className="min-h-[var(--size-touch)] rounded-[var(--radius-input)] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] px-3"
                      value={editForm.timezone}
                      onChange={(e) => setEditForm((f) => ({ ...f, timezone: e.target.value }))}
                    >
                      {COMMON_IANA_TIMEZONES.map((tz) => (
                        <option key={tz} value={tz}>
                          {tz}
                        </option>
                      ))}
                      {!COMMON_IANA_TIMEZONES.includes(editForm.timezone as (typeof COMMON_IANA_TIMEZONES)[number]) ? (
                        <option value={editForm.timezone}>{editForm.timezone}</option>
                      ) : null}
                    </select>
                    <FieldLabel htmlFor={`edit-type-${iv.id}`}>Type</FieldLabel>
                    <select
                      id={`edit-type-${iv.id}`}
                      className="min-h-[var(--size-touch)] rounded-[var(--radius-input)] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] px-3"
                      value={editForm.interview_type}
                      onChange={(e) => setEditForm((f) => ({ ...f, interview_type: e.target.value }))}
                    >
                      {["phone", "video", "onsite", "other"].map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <FieldLabel htmlFor={`edit-parts-${iv.id}`}>Participants</FieldLabel>
                    <Input
                      id={`edit-parts-${iv.id}`}
                      value={editForm.participants}
                      onChange={(e) => setEditForm((f) => ({ ...f, participants: e.target.value }))}
                      placeholder="email@company.com, Name <email@company.com>"
                    />
                    <FieldLabel htmlFor={`edit-notes-${iv.id}`}>Notes</FieldLabel>
                    <TextArea
                      id={`edit-notes-${iv.id}`}
                      value={editForm.notes}
                      onChange={(e) => setEditForm((f) => ({ ...f, notes: e.target.value }))}
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" disabled={interviewBusy}>
                        Save changes
                      </Button>
                      <Button type="button" variant="secondary" onClick={() => setEditingId(null)}>
                        Cancel edit
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {iv.status !== "cancelled" ? (
                      <>
                        <Button type="button" variant="secondary" disabled={interviewBusy} onClick={() => beginEdit(iv)}>
                          Edit
                        </Button>
                        <Button type="button" variant="secondary" disabled={interviewBusy} onClick={() => void onCancelInterview(iv.id)}>
                          Cancel interview
                        </Button>
                      </>
                    ) : null}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={onScheduleInterview} className="flex flex-col gap-3 border-t border-[color:var(--color-divider)] pt-4">
          <h3 className="text-[length:var(--fontSize-small)] font-semibold">Schedule interview</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="iv-start">Start</FieldLabel>
              <Input
                id="iv-start"
                type="datetime-local"
                value={scheduleForm.startLocal}
                onChange={(e) => {
                  const startLocal = e.target.value;
                  setScheduleForm((f) => ({
                    ...f,
                    startLocal,
                    endLocal: f.endLocal || (startLocal ? addMinutesToLocalInput(startLocal, 45) : ""),
                  }));
                }}
                required
              />
            </div>
            <div>
              <FieldLabel htmlFor="iv-end">End</FieldLabel>
              <Input
                id="iv-end"
                type="datetime-local"
                value={scheduleForm.endLocal}
                onChange={(e) => setScheduleForm((f) => ({ ...f, endLocal: e.target.value }))}
              />
            </div>
          </div>
          <FieldLabel htmlFor="iv-tz">Timezone</FieldLabel>
          <select
            id="iv-tz"
            className="min-h-[var(--size-touch)] rounded-[var(--radius-input)] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] px-3"
            value={scheduleForm.timezone}
            onChange={(e) => setScheduleForm((f) => ({ ...f, timezone: e.target.value }))}
          >
            {COMMON_IANA_TIMEZONES.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
            {!COMMON_IANA_TIMEZONES.includes(scheduleForm.timezone as (typeof COMMON_IANA_TIMEZONES)[number]) ? (
              <option value={scheduleForm.timezone}>{scheduleForm.timezone}</option>
            ) : null}
          </select>
          <FieldLabel htmlFor="iv-type">Type</FieldLabel>
          <select
            id="iv-type"
            className="min-h-[var(--size-touch)] rounded-[var(--radius-input)] border border-[color:var(--color-line)] bg-[color:var(--color-surface)] px-3"
            value={scheduleForm.interview_type}
            onChange={(e) => setScheduleForm((f) => ({ ...f, interview_type: e.target.value }))}
          >
            {["phone", "video", "onsite", "other"].map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <FieldLabel htmlFor="iv-parts">Participants</FieldLabel>
          <Input
            id="iv-parts"
            value={scheduleForm.participants}
            onChange={(e) => setScheduleForm((f) => ({ ...f, participants: e.target.value }))}
            placeholder="email@company.com, Recruiter <email@company.com>"
          />
          <FieldLabel htmlFor="iv-notes">Notes</FieldLabel>
          <TextArea
            id="iv-notes"
            value={scheduleForm.notes}
            onChange={(e) => setScheduleForm((f) => ({ ...f, notes: e.target.value }))}
          />
          <Button type="submit" disabled={interviewBusy || !scheduleForm.startLocal}>
            Schedule (in-app record only)
          </Button>
        </form>
      </section>

      {error ? (
        <p className="text-[length:var(--fontSize-small)] text-[color:var(--color-on-tint-red)]">{error}</p>
      ) : null}
    </>
  );
}
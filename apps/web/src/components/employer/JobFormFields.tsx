"use client";

import { FieldLabel, Input, TextArea } from "./ui/Input";
import type { EmployerJob } from "@/lib/employer-api";

export type JobFormState = {
  title: string;
  description_text: string;
  location: string;
  workplace_type: string;
  employment_type: string;
  seniority: string;
  skills: string;
};

export function emptyJobForm(): JobFormState {
  return {
    title: "",
    description_text: "",
    location: "",
    workplace_type: "",
    employment_type: "",
    seniority: "",
    skills: "",
  };
}

export function jobToForm(job: EmployerJob): JobFormState {
  return {
    title: job.title,
    description_text: job.description_text ?? "",
    location: job.location ?? "",
    workplace_type: job.workplace_type ?? "",
    employment_type: job.employment_type ?? "",
    seniority: job.seniority ?? "",
    skills: (job.skills ?? []).join(", "),
  };
}

export function formToPayload(form: JobFormState) {
  const skills = form.skills
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    title: form.title.trim(),
    description_text: form.description_text.trim() || null,
    location: form.location.trim() || null,
    workplace_type: form.workplace_type.trim() || null,
    employment_type: form.employment_type.trim() || null,
    seniority: form.seniority.trim() || null,
    skills: skills.length ? skills : null,
  };
}

export function JobFormFields({
  form,
  onChange,
  disabled,
}: {
  form: JobFormState;
  onChange: (next: JobFormState) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      <FieldLabel htmlFor="title">Job title</FieldLabel>
      <Input
        id="title"
        value={form.title}
        disabled={disabled}
        onChange={(e) => onChange({ ...form, title: e.target.value })}
        required
      />
      <FieldLabel htmlFor="desc">Description</FieldLabel>
      <TextArea
        id="desc"
        value={form.description_text}
        disabled={disabled}
        onChange={(e) => onChange({ ...form, description_text: e.target.value })}
      />
      <FieldLabel htmlFor="location">Location</FieldLabel>
      <Input
        id="location"
        value={form.location}
        disabled={disabled}
        onChange={(e) => onChange({ ...form, location: e.target.value })}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <FieldLabel htmlFor="workplace">Workplace</FieldLabel>
          <Input
            id="workplace"
            placeholder="onsite, hybrid, remote"
            value={form.workplace_type}
            disabled={disabled}
            onChange={(e) => onChange({ ...form, workplace_type: e.target.value })}
          />
        </div>
        <div>
          <FieldLabel htmlFor="employment">Employment type</FieldLabel>
          <Input
            id="employment"
            value={form.employment_type}
            disabled={disabled}
            onChange={(e) => onChange({ ...form, employment_type: e.target.value })}
          />
        </div>
      </div>
      <FieldLabel htmlFor="seniority">Seniority</FieldLabel>
      <Input
        id="seniority"
        value={form.seniority}
        disabled={disabled}
        onChange={(e) => onChange({ ...form, seniority: e.target.value })}
      />
      <FieldLabel htmlFor="skills" hint="Comma-separated must-have skills">
        Skills
      </FieldLabel>
      <Input
        id="skills"
        value={form.skills}
        disabled={disabled}
        onChange={(e) => onChange({ ...form, skills: e.target.value })}
      />
    </div>
  );
}
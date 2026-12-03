export type ResumeTemplateId = "classic" | "product" | "engineering" | "creative";

export type ResumeTemplate = {
  id: ResumeTemplateId;
  label: string;
  description: string;
};

export const RESUME_TEMPLATES: ResumeTemplate[] = [
  {
    id: "classic",
    label: "Classic professional",
    description: "Summary, experience, education, and skills — works for most roles.",
  },
  {
    id: "product",
    label: "Product / PM",
    description: "Impact bullets, roadmaps, and stakeholder work for product roles.",
  },
  {
    id: "engineering",
    label: "Engineering",
    description: "Stack, systems, and projects for software engineers.",
  },
  {
    id: "creative",
    label: "Design / creative",
    description: "Portfolio links, tools, and case highlights for design roles.",
  },
];

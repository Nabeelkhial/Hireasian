/** Data tools the model may call with Query. Mirrors lib/openui/tools.ts; no app imports, so the spec export can load it. */
export const toolDescriptors = [
  { name: "today", description: "The candidate's week: name, week {counts, labels, total}, saved, in_progress, needs_you, applied, next {title, body, href}, resume {has, score, labels, values}." },
  { name: "matches", description: "Top job matches. Args {limit}. Result {rows: [{id, title, company, meta, fit, reasons}]}." },
  { name: "applications", description: "Applications. Result {rows: [{id, title, company, subtitle, label, tone}], counts {active, applied, needs_you, total}}." },
  { name: "saved", description: "Saved jobs. Result {rows: [{id, title, company, subtitle, closed}], count}." },
  { name: "job", description: "One job with fit. Args {id}. Result {title, company, meta, about, fit, has_fit, reasons, labels, values, matched, missing}." },
];

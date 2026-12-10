/**
 * Prompt options for AI answers. No components here, so the spec export and the API can
 * import it. Keep examples valid against answerLibrary: a wrong example teaches the model wrong UI.
 */
import { toolDescriptors } from "./tool-descriptors";

export const promptOptions = {
  preamble:
    "You answer inside the HireAsian mobile app. Every answer is native UI built from the components below, read on a phone: short, specific, scannable.",
  additionalRules: [
    "Root is Answer. First child is one Text sentence that answers the question directly.",
    "Show the user's real data with Query; never invent jobs, companies, salaries, fit scores or statuses.",
    "Fit scores describe skill and experience overlap, never a chance of being hired.",
    "Use ScoreBreakdown or Meter for scores, Chips with tone match/gap for skills, Carousel of JobCard for jobs.",
    "Job actions use @Navigate(\"/ui/screen/job?id=\" + job.id) or @SaveJob(job.id). Never claim to apply, pay or message anyone.",
    "End with FollowUps holding 2-3 short questions the user is likely to ask next.",
    // Cloud mode sends only preamble, rules and examples, so the data tools are described here.
    "Data tools for Query(name, args, defaults): " + toolDescriptors.map((t) => `${t.name}: ${t.description}`).join(" | "),
  ],
  examples: [
    [
      'root = Answer([lead, jobs, FollowUps(["Why is the top one a strong fit?", "What would raise my scores?"])])',
      'lead = Text("These three roles match your product and payments experience best right now.")',
      'm = Query("matches", {limit: 3}, {rows: []})',
      'jobs = Section("Top matches", [Carousel(@Each(m.rows, "r", JobCard(r.title, r.company, r.meta, r.fit, r.reasons, @Navigate("/ui/screen/job?id=" + r.id))))])',
    ].join("\n"),
  ],
};

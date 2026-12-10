/**
 * Component schemas for the HireAsian OpenUI libraries: names, descriptions, props, actions.
 *
 * No React Native here, so both consumers can load it:
 * - lib/openui/library.tsx builds the native libraries with react-lang + renderers;
 * - lib/openui/answer-spec.ts builds the same library with lang-core (component: null) for
 *   `openui generate --spec`, which the API turns into the Gateway system prompt.
 * Names, descriptions and props must stay identical on both sides, which is why they live here.
 */
import { action, defineAction, defineFunction } from "@openuidev/lang-core";
import { z } from "zod/v4";

export const ICONS = [
  "bell", "chevronRight", "arrowUpRight", "bookmark", "briefcase", "sparkles", "pin", "clock", "check",
  "file", "target", "zap", "send", "trend", "settings", "shield", "user", "alert", "eye",
] as const;
const iconSchema = z.enum(ICONS);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Define = (config: { name: string; description: string; props: z.ZodObject<any>; component: any }) => any;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function buildComponents(define: Define, renderers: Record<string, unknown> = {}) {
  const c = (name: string, description: string, props: z.ZodObject<z.ZodRawShape>) =>
    define({ name, description, props, component: renderers[name] ?? null });
  const Text = c(
    "Text",
    "A line or paragraph of text. variant: body (default, 15pt), muted (secondary 13pt), title (card title 16pt), eyebrow (small uppercase jade label).",
    z.object({
      text: z.string(),
      variant: z.enum(["body", "muted", "title", "eyebrow"]).optional(),
    }),
  );
  const Button = c(
    "Button",
    "A button. variant: primary (jade, the one main action), dark, secondary (outlined), ghost (text only). Use one primary per screen.",
    z.object({
      label: z.string(),
      action: action().optional(),
      variant: z.enum(["primary", "dark", "secondary", "ghost"]).optional(),
      icon: iconSchema.optional(),
    }),
  );
  const Buttons = c(
    "Buttons",
    "Two or three buttons side by side (row) or stacked (column, default).",
    z.object({
      buttons: z.array(Button.ref),
      direction: z.enum(["row", "column"]).optional(),
    }),
  );
  const Stat = c(
    "Stat",
    "One number with a label, used inside StatRow. highlight makes the number jade when it is above 0.",
    z.object({ label: z.string(), value: z.number(), highlight: z.boolean().optional() }),
  );
  const StatRow = c(
    "StatRow",
    "Two to four Stats in one white card, divided by hairlines. Use for counts the user checks often.",
    z.object({ stats: z.array(Stat.ref) }),
  );
  const WeekBars = c(
    "WeekBars",
    "Seven daily bars, oldest to today; today is highlighted. values are counts, labels are one-letter weekdays.",
    z.object({ values: z.array(z.number()), labels: z.array(z.string()) }),
  );
  const HeroStats = c(
    "HeroStats",
    "Up to three numbers at the bottom of a Hero, e.g. Saved / In progress / Needs you.",
    z.object({ labels: z.array(z.string()), values: z.array(z.number()) }),
  );
  const Hero = c(
    "Hero",
    "The one dark card per screen holding its most important number (counts up on load). Optional pill text top right (e.g. \"2/3 today\"), and children such as WeekBars and HeroStats.",
    z.object({
      eyebrow: z.string(),
      value: z.number(),
      unit: z.string(),
      pill: z.string().optional(),
      children: z.array(z.union([WeekBars.ref, HeroStats.ref])).optional(),
    }),
  );
  const ScoreRing = c(
    "ScoreRing",
    "A 0-100 score as a ring that sweeps on load. Use for fit and resume quality only, never as a hiring probability.",
    z.object({ score: z.number(), caption: z.string().optional(), size: z.number().optional() }),
  );
  const Meter = c(
    "Meter",
    "A labelled 0-100 bar, e.g. a resume sub-score or one fit factor.",
    z.object({ label: z.string(), value: z.number() }),
  );
  const Funnel = c(
    "Funnel",
    "Pipeline stages with proportional bars. labels and values are parallel arrays; hints optional.",
    z.object({
      labels: z.array(z.string()),
      values: z.array(z.number()),
      hints: z.array(z.string()).optional(),
    }),
  );
  const ScoreBreakdown = c(
    "ScoreBreakdown",
    "A ScoreRing beside 2-6 Meters, e.g. resume strength or a fit breakdown (Skills, Experience, Salary, Location). labels and values are parallel.",
    z.object({
      score: z.number(),
      caption: z.string(),
      labels: z.array(z.string()),
      values: z.array(z.number()),
    }),
  );
  const Chips = c(
    "Chips",
    "Short tags in a wrapping row. tone: match (jade check, a matched skill), gap (muted, missing), neutral.",
    z.object({ items: z.array(z.string()), tone: z.enum(["match", "gap", "neutral"]).optional() }),
  );
  const NextStep = c(
    "NextStep",
    "The single most useful next action, as a tappable card with an icon tile, eyebrow, title and one-line body.",
    z.object({
      title: z.string(),
      body: z.string(),
      action: action(),
      eyebrow: z.string().optional(),
      icon: iconSchema.optional(),
    }),
  );
  const JobCard = c(
    "JobCard",
    "A job in a horizontal carousel: company initials, fit ring (0-100), title, meta line (company · city · posted), up to 2 reasons it fits.",
    z.object({
      title: z.string(),
      company: z.string(),
      meta: z.string(),
      fit: z.number().optional(),
      reasons: z.array(z.string()).optional(),
      action: action().optional(),
    }),
  );
  const Carousel = c(
    "Carousel",
    "Horizontal scrolling row of JobCards; the next card peeks so the scroll is obvious.",
    z.object({ cards: z.array(JobCard.ref) }),
  );
  const Row = c(
    "Row",
    "A list row: optional icon tile or company initials (logo), title, subtitle, a trailing value or status, and a chevron when it has an action.",
    z.object({
      title: z.string(),
      subtitle: z.string().optional(),
      action: action().optional(),
      icon: iconSchema.optional(),
      logo: z.string().optional(),
      value: z.string().optional(),
      status: z.enum(["active", "waiting", "done", "closed"]).optional(),
    }),
  );
  const ToggleRow = c(
    "ToggleRow",
    "A settings row with a switch. name is the setting key (e.g. \"discoverable\"); value is its current saved value. Flipping it saves right away and reverts if the save fails.",
    z.object({
      name: z.string(),
      title: z.string(),
      subtitle: z.string().optional(),
      value: z.boolean().optional(),
    }),
  );
  const List = c(
    "List",
    "A white rounded group of Rows / ToggleRows with hairline dividers. Optional title above it.",
    z.object({
      rows: z.array(z.union([Row.ref, ToggleRow.ref])),
      title: z.string().optional(),
    }),
  );
  const RankRow = c(
    "RankRow",
    "A ranked candidate for recruiters: rank number, name (or anonymised id), headline, fit ring, up to 3 reason chips and 1 risk. Never use age, gender, ethnicity, religion, photo or name as reasons.",
    z.object({
      rank: z.number(),
      name: z.string(),
      headline: z.string(),
      fit: z.number(),
      reasons: z.array(z.string()).optional(),
      risk: z.string().optional(),
      action: action().optional(),
    }),
  );
  const Checklist = c(
    "Checklist",
    "Setup progress: a bar plus numbered steps; done steps show a check and are struck through.",
    z.object({
      title: z.string(),
      labels: z.array(z.string()),
      done: z.array(z.boolean()),
      action: action().optional(),
    }),
  );
  const Empty = c(
    "Empty",
    "An empty, error or offline state with one way forward. kind: empty, error, offline, info.",
    z.object({
      kind: z.enum(["empty", "error", "offline", "info"]),
      title: z.string(),
      body: z.string(),
      actionLabel: z.string().optional(),
      action: action().optional(),
    }),
  );
  const BLOCKS = () => [
    Text.ref, Buttons.ref, Button.ref, StatRow.ref, Hero.ref, ScoreRing.ref, Meter.ref, Funnel.ref, ScoreBreakdown.ref,
    Chips.ref, NextStep.ref, Carousel.ref, List.ref, RankRow.ref, Checklist.ref, Empty.ref,
  ];
  const Section = c(
    "Section",
    "A titled group of blocks. Optional link on the right (e.g. \"See all\") with its action.",
    z.object({
      title: z.string(),
      children: z.array(z.union(BLOCKS())),
      linkLabel: z.string().optional(),
      linkAction: action().optional(),
    }),
  );
  const CardBlock = c(
    "Card",
    "A white card holding a few blocks, e.g. a Funnel with a Text hint.",
    z.object({ children: z.array(z.union(BLOCKS())) }),
  );
  const Greeting = c(
    "Greeting",
    "Top of Today: avatar initials, date, \"Good morning, {name}\", and a bell that opens notifications.",
    z.object({ name: z.string(), unread: z.number().optional() }),
  );
  const Screen = c(
    "Screen",
    "Root of every screen. title is the large page title (omit when the first child is Greeting). Children appear top to bottom with entrance motion on first load.",
    z.object({
      children: z.array(z.union([Greeting.ref, Section.ref, CardBlock.ref, ...BLOCKS()])),
      title: z.string().optional(),
      subtitle: z.string().optional(),
    }),
  );
  const FollowUps = c(
    "FollowUps",
    "2-3 short follow-up questions the user can tap to ask next. Put at the end of an answer.",
    z.object({ questions: z.array(z.string()) }),
  );
  const Answer = c(
    "Answer",
    "Root of every assistant answer: blocks top to bottom. Start with a one-sentence Text that answers the question, then cards, then FollowUps.",
    z.object({ children: z.array(z.union([Section.ref, CardBlock.ref, FollowUps.ref, ...BLOCKS()])) }),
  );
  return { Text, Button, Buttons, Stat, StatRow, WeekBars, HeroStats, Hero, ScoreRing, Meter, Funnel, ScoreBreakdown, Chips, NextStep, JobCard, Carousel, Row, ToggleRow, List, RankRow, Checklist, Empty, Section, CardBlock, Greeting, Screen, FollowUps, Answer };
}

/** Opens an app route, e.g. "/job/j1" or "/ui/screen/settings". The host validates it against the route allowlist. */
export const navigate = defineAction({
  name: "Navigate",
  description: "Open an app screen by route, e.g. \"/job/\" + job.id, \"/ui/screen/settings\", \"/paywall\".",
  params: z.object({ href: z.string() }),
});

export const saveJob = defineAction({
  name: "SaveJob",
  description: "Save a job to the user's Saved list.",
  params: z.object({ jobId: z.string() }),
});

export const askAssistant = defineAction({
  name: "AskAssistant",
  description: "Open the AI assistant with a question about the current item, e.g. \"Why is this an 86 fit?\".",
  params: z.object({ question: z.string(), surface: z.enum(["career", "job_fit", "resume", "interview", "recruiter"]).optional(), id: z.string().optional() }),
});

export const percent = defineFunction({
  name: "Percent",
  description: "part / total as a whole number 0-100.",
  params: z.object({ part: z.number(), total: z.number() }),
  returns: z.number(),
  fn: ({ part, total }) => (total > 0 ? Math.round((part / total) * 100) : 0),
});

/** Components a server-driven screen may use (root: Screen). */
export const SCREEN_COMPONENTS = [
  "Screen", "Greeting", "Section", "CardBlock", "Text", "Button", "Buttons", "Stat", "StatRow", "WeekBars", "Hero", "HeroStats",
  "ScoreRing", "Meter", "Funnel", "ScoreBreakdown", "Chips", "NextStep", "JobCard", "Carousel", "Row", "ToggleRow", "List",
  "RankRow", "Checklist", "Empty",
] as const;

/** Components an AI answer may use (root: Answer). No full-page or settings components. */
export const ANSWER_COMPONENTS = [
  "Answer", "FollowUps", "Section", "CardBlock", "Text", "Button", "Buttons", "StatRow", "Stat", "Meter", "Funnel", "ScoreRing",
  "ScoreBreakdown", "Chips", "NextStep", "Carousel", "JobCard", "List", "Row", "Checklist", "Empty",
] as const;

export const componentGroups = [
  { name: "Layout", components: ["Screen", "Greeting", "Section", "Card"] },
  { name: "Data", components: ["Hero", "HeroStats", "WeekBars", "StatRow", "Stat", "Funnel", "ScoreRing", "ScoreBreakdown", "Meter", "Chips"] },
  { name: "Content", components: ["NextStep", "Carousel", "JobCard", "List", "Row", "ToggleRow", "RankRow", "Checklist", "Text"] },
  { name: "Actions & states", components: ["Button", "Buttons", "Empty"] },
];

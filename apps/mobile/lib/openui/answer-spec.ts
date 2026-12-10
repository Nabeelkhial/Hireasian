/**
 * Node-safe copy of the answer library for the OpenUI CLI (no React Native imports):
 *   pnpm --filter @hireasian/mobile openui:spec
 * writes services/api/app/openui/answer.spec.json, which the API sends to Gateway.
 * Built from the same ./schema as the app's answerLibrary, so the two can't drift.
 */
import { createLibrary, defineComponent } from "@openuidev/lang-core";
import { ANSWER_COMPONENTS, buildComponents, navigate, percent, saveJob } from "./schema";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const C = buildComponents(defineComponent as any) as Record<string, any>;

export const library = createLibrary({
  id: "hireasian-answers",
  root: "Answer",
  components: ANSWER_COMPONENTS.map((n) => C[n]),
  actions: [navigate, saveJob],
  functions: [percent],
});

export { promptOptions } from "./prompt-options";

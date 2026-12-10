// Renders the full OpenUI system prompt for providers called without Gateway (Bedrock).
// Gateway gets the short cloud config instead. Run after openui:spec: pnpm --filter @hireasian/mobile openui:prompt
import { generateSystemPrompt } from "@openuidev/lang-core";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = join(dirname(fileURLToPath(import.meta.url)), "../../../services/api/app/openui");
const { promptOptions, ...library } = JSON.parse(readFileSync(join(dir, "answer.spec.json"), "utf8"));
writeFileSync(join(dir, "answer.prompt.txt"), generateSystemPrompt({ library, promptOptions }));

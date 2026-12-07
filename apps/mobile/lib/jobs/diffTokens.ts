/**
 * Local token diff — mirrors services/api job_resume_tailoring/diff.py roughly
 * (whitespace runs, word runs, single punctuation marks). Used as a fallback
 * when the server did not return diff_tokens, and for live edit previews.
 */

export type DiffToken = { op: "equal" | "insert" | "delete"; text: string };

const TOKEN_RE = /\s+|[\p{L}\p{N}_'’-]+|[^\p{L}\p{N}_\s]/gu;

export function tokenize(text: string | null | undefined): string[] {
  return (text ?? "").match(TOKEN_RE) ?? [];
}

type Raw = { op: DiffToken["op"]; tokens: string[] };

function lcsOps(a: string[], b: string[]): Raw[] {
  const n = a.length;
  const m = b.length;
  // dp[i][j] = LCS length of a[i:], b[j:]
  const dp: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out: Raw[] = [];
  const push = (op: DiffToken["op"], token: string) => {
    const last = out[out.length - 1];
    if (last && last.op === op) last.tokens.push(token);
    else out.push({ op, tokens: [token] });
  };
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      push("equal", a[i]);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      push("delete", a[i++]);
    } else {
      push("insert", b[j++]);
    }
  }
  while (i < n) push("delete", a[i++]);
  while (j < m) push("insert", b[j++]);
  return out;
}

/** Returns merged same-op runs; deletes always precede inserts within a change. */
export function computeLocalDiff(
  original: string | null | undefined,
  proposed: string | null | undefined,
): DiffToken[] {
  const a = tokenize(original);
  const b = tokenize(proposed);
  if (!a.length && !b.length) return [];
  const raw = lcsOps(a, b);

  // Normalise: within a run of non-equal ops, emit delete before insert.
  const result: DiffToken[] = [];
  const push = (op: DiffToken["op"], text: string) => {
    if (!text) return;
    const last = result[result.length - 1];
    if (last && last.op === op) last.text += text;
    else result.push({ op, text });
  };
  let k = 0;
  while (k < raw.length) {
    if (raw[k].op === "equal") {
      push("equal", raw[k].tokens.join(""));
      k++;
      continue;
    }
    let del = "";
    let ins = "";
    while (k < raw.length && raw[k].op !== "equal") {
      if (raw[k].op === "delete") del += raw[k].tokens.join("");
      else ins += raw[k].tokens.join("");
      k++;
    }
    push("delete", del);
    push("insert", ins);
  }
  return result;
}

/** Prefer server tokens; fall back to a local diff. */
export function resolveDiffTokens(
  serverTokens: DiffToken[] | undefined | null,
  original: string | null | undefined,
  proposed: string | null | undefined,
): DiffToken[] {
  if (serverTokens && serverTokens.length) return serverTokens;
  return computeLocalDiff(original, proposed);
}

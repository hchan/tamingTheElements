/**
 * Shared scout brief parser (scout-to-ideas and scout-brief-check both use it).
 * Canonical form: a `## <slug>` heading, then `key: value` field lines (files, goal, test, acceptance, ...);
 * a `pool:check exit N` note and `dropped`/`blocked` may sit on the heading or any line of the block.
 * Accepted legacy form: a top-level bullet `- <slug> ... pool:check exit N`.
 * A bullet whose first word is a field key (`- files: a.ts`) is a field line, never a slug.
 */

export const FIELD_KEYS = ['files', 'goal', 'test', 'acceptance', 'sim', 'size', 'blocked-by', 'priority', 'pool'] as const;
const FIELD_SET: ReadonlySet<string> = new Set(FIELD_KEYS);

export const HEADING_RE = /^##\s+`?([a-z0-9][a-z0-9-]*)`?\s*$/;
const BULLET_RE = /^[-*]\s+`?([a-z0-9][a-z0-9-]*)`?/;
export const FIELD_LINE_RE = /^\s*[-*]?\s*(files|goal|test|acceptance|sim|size|blocked-by|priority):\s*(.*)$/;

/**
 * Optional-but-flagged `already-done-check: <result>` line (the `git log -S<symbol>` / `git grep` run and its result).
 * Not in FIELD_KEYS (that list mirrors the coordinator-loop rule text); scout-brief-check warns when a block lacks it.
 */
export const ALREADY_DONE_RE = /^\s*[-*]?\s*already-done-check:\s*\S/;

/**
 * Optional-but-flagged `touched-since: <git log <last-green>..main -- <spec> output>` line for red-fix briefs.
 * A red-fix brief has a slug matching RED_FIX_SLUG_RE or names a tests/e2e/*.spec.ts.
 */
export const TOUCHED_SINCE_RE = /^\s*[-*]?\s*touched-since:\s*\S/;
export const RED_FIX_SLUG_RE = /red-fix|fix-red/;
export const E2E_SPEC_RE = /tests\/e2e\/[\w./-]*\.spec\.ts/;

export interface ScoutBrief {
  slug: string;
  form: 'heading' | 'bullet';
  /** Heading or bullet line plus, for headings, every line up to the next heading. */
  lines: string[];
}

/** Briefs in input order (duplicates kept). Indented bullets and field-key bullets are not briefs. */
export function parseScoutBriefs(text: string): ScoutBrief[] {
  const out: ScoutBrief[] = [];
  let cur: ScoutBrief | undefined;
  for (const line of text.split('\n')) {
    const h = HEADING_RE.exec(line);
    if (h) { cur = { slug: h[1] as string, form: 'heading', lines: [line] }; out.push(cur); continue; }
    if (/^#{1,6}\s/.test(line)) { cur = undefined; continue; }
    if (cur) { cur.lines.push(line); continue; }
    const b = BULLET_RE.exec(line);
    if (b && !FIELD_SET.has(b[1] as string) && !FIELD_LINE_RE.test(line) && !/^[-*]\s+already-done-check:/.test(line)) out.push({ slug: b[1] as string, form: 'bullet', lines: [line] });
  }
  return out;
}

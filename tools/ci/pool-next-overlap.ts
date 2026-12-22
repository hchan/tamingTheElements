/** Pure helpers for `pool:check --next`: flag ideas whose files overlap a queued branch, and summarise blocker counts. */

/** Paths an idea names: `files:` line (front matter or body), `Files:` line, or a `## Files` section's bullets. */
export function ideaPaths(text: string): string[] {
  const tokens: string[] = [];
  const line = /^[\s*_-]*files:[*_\s]*([^\n]*)$/im.exec(text)?.[1];
  if (line) tokens.push(...line.split(/[,\s]+/));
  const sec = /^##\s+Files\s*\n([\s\S]*?)(?=\n##\s|(?![\s\S]))/im.exec(text)?.[1];
  if (sec) tokens.push(...sec.split(/[\s,]+/));
  return [...new Set(tokens.map((t) => t.replace(/[`*]/g, '').replace(/[.;:]+$/, '')).filter((t) => /^[\w.@/-]+$/.test(t) && (t.includes('/') || /\.\w+$/.test(t))))];
}

const same = (a: string, b: string): boolean => a === b || (a.endsWith('/') && b.startsWith(a)) || (b.endsWith('/') && a.startsWith(b));

/** First `<branch>:<file>` where an idea file equals (or is under/over a directory of) a file changed on a queued branch; undefined when none. */
export function overlapMarker(ideaFiles: readonly string[], queuedFiles: ReadonlyMap<string, readonly string[]>): string | undefined {
  for (const [branch, files] of queuedFiles) for (const f of ideaFiles) { const hit = files.find((q) => same(f, q)); if (hit !== undefined) return `${branch}:${hit}`; }
  return undefined;
}

/** Queued branches from `mq.queue` text (`branch<TAB>subject` lines) minus those whose `mq: <branch> rc=` line is in the runner log. Missing text gives []. */
export function queuedBranches(queueText: string | undefined, runnerLog: string | undefined): string[] {
  if (!queueText) return [];
  const log = runnerLog ?? '';
  return queueText.split('\n').map((l) => l.split('\t')[0]?.trim() ?? '').filter((b) => b !== '' && !log.includes(`mq: ${b} rc=`));
}

/** Rows are reason names (`blocked-by`, `overlap`, `sim`, ...): one line `blocked: blocked-by 2, overlap 1`; undefined when empty. */
export function blockerSummary(rows: readonly string[]): string | undefined {
  if (rows.length === 0) return undefined;
  const n = new Map<string, number>();
  for (const r of rows) n.set(r, (n.get(r) ?? 0) + 1);
  return `blocked: ${[...n].map(([k, v]) => `${k} ${String(v)}`).join(', ')}`;
}

/** Appends ` overlap=<branch>:<file>` to each `candidate <slug> ...` line whose idea overlaps; returns the lines and the overlap count. */
export function annotateCandidates(lines: string, ideaText: (slug: string) => string, queued: ReadonlyMap<string, readonly string[]>): { text: string; overlaps: number } {
  let overlaps = 0;
  const text = lines.split('\n').map((l) => {
    const slug = /^candidate (\S+)/.exec(l)?.[1];
    const m = slug === undefined ? undefined : overlapMarker(ideaPaths(ideaText(slug)), queued);
    if (m === undefined) return l;
    overlaps++;
    return `${l} overlap=${m}`;
  }).join('\n');
  return { text, overlaps };
}

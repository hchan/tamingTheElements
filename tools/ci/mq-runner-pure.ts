/**
 * Pure helpers for the serial merge runner (tools/ci/mq-runner.ts): queue lines are `branch<TAB>subject`; duplicates by
 * branch are dropped (first wins), and a merge that exits 4 (conflict abort), 5 (conflict markers), 7 (reverted new red) or 10 (invalid JSON), or a stale base (8), yields a
 * "resolve and requeue" row for `ready.md` so the coordinator can refill from it.
 */
import { EXIT_CONFLICT, EXIT_STALE_FORK, RC_TABLE } from './mq-rc';

export { EXIT_CONFLICT };
/** Pseudo exit code for a branch the runner refused before merging because its base is stale. */
export const EXIT_STALE_BASE = EXIT_STALE_FORK;
/** A branch whose base is more than this many first-parent commits behind main is refused (estimate, not measured). */
export const MAX_BASE_BEHIND = 100;

/** Git args for the stale check: exit 0 when `main~MAX` is an ancestor of the branch (base fresh enough), 1 when stale. */
export const staleBaseArgs = (branch: string, max: number = MAX_BASE_BEHIND): string[] => ['merge-base', '--is-ancestor', `main~${String(max)}`, branch];

/** `git merge-base --is-ancestor` status: 0 fresh, 1 stale; any other status (e.g. main shorter than max) is treated as fresh. */
export const isStaleBase = (status: number | null): boolean => status === 1;

export const queueBranch = (line: string): string => line.split('\t')[0] as string;

/** Drops blank lines and later lines for a branch already queued (first wins). */
export function dedupeQueue(lines: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const l of lines) {
    if (!l.trim()) continue;
    const b = queueBranch(l);
    if (seen.has(b)) continue;
    seen.add(b);
    out.push(l);
  }
  return out;
}

export const briefSlug = (branch: string): string => `resolve-${branch.replace(/[^A-Za-z0-9._-]/g, '-')}`;

const WHY: Record<number, string> = { ...Object.fromEntries(RC_TABLE.filter((e) => e.why).map((e) => [e.code, e.why as string])), [EXIT_STALE_BASE]: `base is more than ${String(MAX_BASE_BEHIND)} commits behind main` };

/**
 * ready.md text to append for a failed merge (rc 4, 5, 7, 8 or 10), or '' when rc needs no brief or the slug is already listed.
 * The second line is a non-row note (parseReady skips it).
 */
export function resolveBrief(branch: string, subject: string, rc: number, existingReady: string, markerAt = ''): string {
  const why = WHY[rc];
  if (!why) return '';
  const slug = briefSlug(branch);
  if (existingReady.split('\n').some((l) => l.startsWith(`- ${slug} |`))) return '';
  return `- ${slug} | size:S | files: | shared: | sim:no | probe:\n  note: rc ${String(rc)} ${why}${markerAt ? ` (first at ${markerAt})` : ''}; resolve against current main and requeue branch ${branch} ("${subject}")\n`;
}

/** Runner log file name (inside ~/claudetmp); the skip line is appended here as well as printed. */
export const RUNNER_LOG = 'mq-runner.log';
export const skipLine = (branch: string): string => `mq: skip ${branch} (0 ahead or missing)`;

/**
 * `== waiting on gate ==` block of `pnpm coord:show`: builders whose worktree `.scratch/check-pc.log` has a `submitted` line and no
 * `exit` line yet. ListAgents shows these as completed, so a count of them must not read as free slots. Never throws.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { WorktreeInfo } from './coord-worktrees';

export type ReadText = (file: string) => string;
const defaultRead: ReadText = (f) => readFileSync(f, 'utf8');

/** Pure: a `check:pc: submitted <job>` line and no `exit N` line (bare, or in `... -> exit N`). Returns the job id, else null. */
export function waitingJob(log: string): string | null {
  if (/^exit \d+\s*$/m.test(log) || /-> exit \d+/.test(log)) return null;
  const subs = [...log.matchAll(/^check:pc: submitted (\S+)/gm)];
  return subs.length ? (subs[subs.length - 1]?.[1] ?? null) : null;
}

export function waitingOnGate(trees: readonly WorktreeInfo[], read: ReadText = defaultRead): string[] {
  const out: string[] = [];
  for (const t of trees) {
    try {
      const job = waitingJob(read(join(t.path, '.scratch', 'check-pc.log')));
      if (job) out.push(`${t.branch} | ${job} | waiting on gate (not a free slot)`);
    } catch { /* no log or unreadable: not waiting */ }
  }
  return out;
}

export function waitingOnGateText(trees: readonly WorktreeInfo[], read?: ReadText): string {
  const lines = waitingOnGate(trees, read);
  return lines.length ? lines.join('\n') : '(none)';
}

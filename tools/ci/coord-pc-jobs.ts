/**
 * `== waiting pc jobs ==` block of `pnpm coord:show`: for each builder worktree whose `.scratch/pc-queue-status.json` names a PC job,
 * `branch | job | pending|pass|red`, the verdict taken from the run ledger (runs.jsonl, matched on rawId). Never throws.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { WorktreeInfo } from './coord-worktrees';
import type { RunRow } from './run-ledger';

export type PcJobVerdict = 'pending' | 'pass' | 'red';
export type ReadText = (file: string) => string;

const defaultRead: ReadText = (f) => readFileSync(f, 'utf8');

/** Pure: pending until an end row with this rawId exists; then pass for a pass verdict, else red. */
export function jobVerdict(job: string, rows: readonly RunRow[]): PcJobVerdict {
  const end = rows.filter((r) => r.rawId === job && r.event === 'end').pop();
  if (!end) return 'pending';
  return end.verdict === 'pass' || end.verdict === 'green' ? 'pass' : 'red';
}

export function waitingPcJobs(trees: readonly WorktreeInfo[], rows: readonly RunRow[], read: ReadText = defaultRead): string[] {
  const out: string[] = [];
  for (const t of trees) {
    try {
      const job = (JSON.parse(read(join(t.path, '.scratch', 'pc-queue-status.json'))) as { job?: unknown }).job;
      if (typeof job === 'string' && job) out.push(`${t.branch} | ${job} | ${jobVerdict(job, rows)}`);
    } catch { /* no status file or unreadable: not waiting */ }
  }
  return out;
}

export function waitingPcJobsText(trees: readonly WorktreeInfo[], rows: readonly RunRow[], read?: ReadText): string {
  const lines = waitingPcJobs(trees, rows, read);
  return lines.length ? lines.join('\n') : '(none)';
}

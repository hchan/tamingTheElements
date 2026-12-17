/**
 * `== queue-ready ==` block of `pnpm coord:show`: `worktree-agent-*` branches that are ahead of main, have a clean worktree,
 * are not in the merge queue file and whose `(<slug>)` has no merge on main. Read-only; never queues or merges. Never throws.
 * gate column from `<worktree>/.scratch/gate-result.json` `{exit, sha}`: green (exit 0, sha = head), stale (sha differs), else unknown; corrupt JSON (parse failure or non-object) is `corrupt`, shown as `gate UNREADABLE`.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { WorktreeInfo } from './coord-worktrees';
import { mqDir } from './mq-dir';

export const mqQueuePath = (env: NodeJS.ProcessEnv = process.env): string => join(mqDir(env), 'mq.queue');
export type GateState = 'green' | 'stale' | 'unknown' | 'corrupt';
export interface QueueReadyIo {
  git: (cwd: string, args: string[]) => string;
  /** File text or undefined when absent. */
  read: (path: string) => string | undefined;
}
export interface QueueReadyRow { branch: string; sha: string; slug: string; subject: string; gate: GateState }

export function gateState(text: string | undefined, head: string): GateState {
  if (text === undefined) return 'unknown';
  try {
    const g = JSON.parse(text) as { exit?: unknown; sha?: unknown } | null;
    if (typeof g !== 'object' || g === null || Array.isArray(g)) return 'corrupt';
    if (typeof g.sha !== 'string' || g.sha === '') return 'unknown';
    if (g.sha !== head) return 'stale';
    return g.exit === 0 ? 'green' : 'unknown';
  } catch { return 'corrupt'; }
}

/** `Merge branch 'main' into <wt>` (or `Merge remote-tracking branch ...main`): a tip that only syncs the worktree with main. */
export const isMergeFromMain = (subject: string): boolean => /^Merge (remote-tracking )?branch '(origin\/)?main'/.test(subject);

/** `merged` (when given) receives the count of branches skipped because they carry no non-merge commit beyond main (tip already in main, or only `Merge branch 'main'` commits). */
export function queueReady(trees: readonly WorktreeInfo[], mergeSubjects: string, queueText: string, io: QueueReadyIo, unreadable: string[] = [], merged: { count: number } = { count: 0 }): QueueReadyRow[] {
  const out: QueueReadyRow[] = [];
  for (const t of trees) {
    if (!t.branch.startsWith('worktree-agent-')) continue;
    try {
      if (io.git(t.path, ['status', '--porcelain']).trim() !== '') continue;
      if (Number(io.git(t.path, ['rev-list', '--no-merges', '--count', 'main..HEAD']).trim()) === 0) { merged.count++; continue; }
      const sha = io.git(t.path, ['rev-parse', 'HEAD']).trim();
      if (queueText.includes(t.branch) || queueText.includes(sha)) continue;
      let subject = io.git(t.path, ['log', '-1', '--format=%s']).trim();
      if (isMergeFromMain(subject)) subject = io.git(t.path, ['log', '-1', '--no-merges', '--format=%s', 'main..HEAD']).trim() || subject;
      const slug = /\(([^()\s]+)\)\s*$/.exec(subject)?.[1] ?? '';
      if (slug && mergeSubjects.includes(`(${slug})`)) continue;
      out.push({ branch: t.branch, sha: sha.slice(0, 9), slug: slug || '-', subject, gate: gateState(io.read(join(t.path, '.scratch', 'gate-result.json')), sha) });
    } catch { unreadable.push(t.branch); }
  }
  return out;
}

export const formatQueueReady = (rows: readonly QueueReadyRow[]): string =>
  rows.length === 0 ? '(none)' : rows.map((r) => `${r.branch}  ${r.sha}  ${r.slug}  ${r.subject}  ${r.gate === 'corrupt' ? 'gate UNREADABLE' : `gate:${r.gate}`}`).join('\n');

export function queueReadyText(trees: readonly WorktreeInfo[], io: QueueReadyIo, queuePath = mqQueuePath()): string {
  try {
    const subjects = io.git(trees[0]?.path ?? '.', ['log', 'main', '--merges', '-n', '3000', '--format=%s']);
    const unreadable: string[] = [];
    const merged = { count: 0 };
    const text = formatQueueReady(queueReady(trees, subjects, io.read(queuePath) ?? '', io, unreadable, merged));
    const withMerged = merged.count === 0 ? text : `${text}\n${String(merged.count)} already in main`;
    return unreadable.length === 0 ? withMerged : `${withMerged}\nunreadable: ${unreadable.join(', ')}`;
  } catch { return '(unavailable)'; }
}

export const realQueueReadyIo = (git: (cwd: string, args: string[]) => string): QueueReadyIo => ({
  git,
  read: (p) => { try { return readFileSync(p, 'utf8'); } catch { return undefined; } },
});

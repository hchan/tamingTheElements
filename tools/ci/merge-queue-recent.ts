/**
 * After a merge, re-run the tests/repo files that recent merges on main added or changed (a test added by an
 * earlier merge can break after a later one; per-merge checks only see the branch's own diff). Warn-only: the
 * merge is already done, so a red here is a clear log line, never a revert. Pure helpers tested by
 * tests/repo/merge-queue-recent-tests.test.ts.
 */
import { spawnSync } from 'node:child_process';
import { queueTestEnv } from './mq-test-env';

export const DEFAULT_RECENT_MERGES = 10;
export const MAX_RECENT_FILES = 40;
export const RECENT_TIMEOUT_MS = 60_000;

const REPO_TEST = /^tests\/repo\/.+\.test\.ts$/;

export function recentMergeCount(env: Record<string, string | undefined>): number {
  const raw = env['MQ_RECENT_MERGES'];
  if (raw === undefined || !/^\d{1,6}$/.test(raw)) return DEFAULT_RECENT_MERGES; // digits only: '0x10', '1e1', ' 5 ' are not counts
  const n = Number(raw);
  return n > 0 ? n : DEFAULT_RECENT_MERGES;
}

/** `perMerge` = each merge's added/changed files, newest merge first. Returns tests/repo test files, deduplicated, newest first, capped. */
export function recentTestFiles(perMerge: readonly (readonly string[])[], exists: (p: string) => boolean, cap = MAX_RECENT_FILES): string[] {
  const seen = new Set<string>();
  for (const files of perMerge) {
    for (const f of files) if (REPO_TEST.test(f) && exists(f)) seen.add(f);
    if (seen.size >= cap) break;
  }
  return [...seen].slice(0, cap);
}

/** FAIL lines (file > test name) from vitest output, so the red line names the tests. */
export function failedTestLines(out: string, max = 10): string[] {
  const lines = out.split('\n').map((l) => l.trim()).filter((l) => /^(FAIL|×)\s/.test(l));
  return [...new Set(lines)].slice(0, max);
}

export function recentRedLine(files: readonly string[], out: string): string {
  const names = failedTestLines(out);
  return `merge:queue: WARN recent merged tests red (merge kept, not reverted): ${names.length ? names.join(' | ') : `see log; ran ${files.join(', ')}`}`;
}

/** Files added/changed by the last `n` first-parent merges on HEAD, newest first. */
export function recentMergeFiles(n: number, cwd?: string): string[][] {
  const g = (a: string[]): string => spawnSync('git', a, { encoding: 'utf8', cwd, maxBuffer: 1 << 26 }).stdout ?? '';
  const shas = g(['log', '--first-parent', '--merges', '-n', String(n), '--format=%H']).split('\n').filter(Boolean);
  return shas.map((s) => g(['diff', '--name-only', '--diff-filter=AM', `${s}^1`, s]).split('\n').filter(Boolean));
}

/** Runs the selection through cpu-slot-queued vitest (repo project only, 60 s cap). `warn` is set on red or timeout. */
export function runRecentTests(exists: (p: string) => boolean, env: NodeJS.ProcessEnv = process.env, cwd?: string): { files: string[]; warn?: string } {
  const files = recentTestFiles(recentMergeFiles(recentMergeCount(env), cwd), exists);
  if (!files.length) return { files };
  const r = spawnSync('corepack', ['pnpm', 'exec', 'vitest', 'run', '--project', 'repo', ...files], { encoding: 'utf8', cwd, maxBuffer: 1 << 28, timeout: RECENT_TIMEOUT_MS, env: { ...queueTestEnv(env), TTE_CPU_SLOT_QUEUE: '1', TTE_CPU_SLOT_PRIORITY: 'high' } });
  const out = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
  if (r.error || r.signal) return { files, warn: `merge:queue: WARN recent merged tests did not finish within ${String(RECENT_TIMEOUT_MS / 1000)} s (merge kept): ${String(files.length)} files` };
  return r.status === 0 ? { files } : { files, warn: recentRedLine(files, out) };
}

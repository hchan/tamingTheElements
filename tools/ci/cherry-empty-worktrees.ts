/**
 * Report-only: linked worktrees that are clean, idle (.scratch/progress.log untouched for 2 h, or absent) and whose
 * branch has no commits missing from main by patch-id (`git cherry main <branch>` prints no `+` line). Never removes anything.
 */
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { parseWorktrees } from './coord-worktrees';

export const IDLE_MS = 2 * 3_600_000;
export type Run = (cwd: string, args: string[]) => string;
const defaultRun: Run = (cwd, args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 20_000 });

function idle(path: string, nowMs: number): boolean {
  try { return nowMs - statSync(join(path, '.scratch', 'progress.log')).mtimeMs > IDLE_MS; } catch { return true; }
}

export function cherryEmptyWorktrees(cwd: string, nowMs = Date.now(), run: Run = defaultRun): string[] {
  const names: string[] = [];
  for (const t of parseWorktrees(run(cwd, ['worktree', 'list', '--porcelain']))) {
    try {
      if (run(t.path, ['status', '--porcelain']).trim()) continue;
      if (!idle(t.path, nowMs)) continue;
      if (run(t.path, ['cherry', 'main', t.branch]).split('\n').some((l) => l.startsWith('+'))) continue;
      names.push(t.branch);
    } catch { /* unreadable worktree: skip */ }
  }
  return names;
}

export function cherryEmptyText(cwd: string, nowMs = Date.now(), run: Run = defaultRun): string {
  try {
    const n = cherryEmptyWorktrees(cwd, nowMs, run);
    return `cherry-empty clean idle worktrees (report only, removal is disk-guard's): ${String(n.length)}${n.length ? ` | ${n.join(', ')}` : ''}`;
  } catch { return 'cherry-empty worktrees: (unavailable)'; }
}

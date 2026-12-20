/** Pending PC check jobs per builder worktree, parsed from each `.claude/worktrees/<name>/.scratch/cb.log` (pure parser + tolerant reader). */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export type WorktreeCheck = { state: 'running' | 'done'; job: string; sha: string; exit?: number };

const SUBMITTED = /^gate: submitted (\S+) for (\S+)/;
const RAN = /^gate ran on: .*-> exit (\d+)/;
const RC = /^(?:job end )?rc=(\d+)/;

/** Last `gate: submitted` in the log: RUNNING until a later `gate ran on ... -> exit N` or `rc=N` line, then DONE N; null when none was submitted. */
export function parseCheckLog(text: string): WorktreeCheck | null {
  let cur: WorktreeCheck | null = null;
  for (const line of text.split('\n')) {
    const s = SUBMITTED.exec(line);
    if (s) { cur = { state: 'running', job: s[1] ?? '', sha: s[2] ?? '' }; continue; }
    if (!cur || cur.state === 'done') continue;
    const m = RAN.exec(line) ?? RC.exec(line);
    if (m) cur = { ...cur, state: 'done', exit: Number(m[1]) };
  }
  return cur;
}

/** One line per worktree: `pc-gate: worktree <name>: check RUNNING job <id> for <sha>` or `DONE <n>`. */
export function worktreeCheckLine(name: string, c: WorktreeCheck): string {
  const what = c.state === 'running' ? 'RUNNING' : `DONE ${String(c.exit)}`;
  return `pc-gate: worktree ${name}: check ${what} job ${c.job} for ${c.sha}`;
}

/** Lines for every worktree under `worktreesDir` with a submitted check; unreadable or missing logs are skipped. */
export function worktreeCheckLines(worktreesDir: string): string[] {
  if (!existsSync(worktreesDir)) return [];
  const out: string[] = [];
  for (const name of readdirSync(worktreesDir).sort()) {
    try {
      const c = parseCheckLog(readFileSync(join(worktreesDir, name, '.scratch', 'cb.log'), 'utf8'));
      if (c) out.push(worktreeCheckLine(name, c));
    } catch { /* no log */ }
  }
  return out;
}

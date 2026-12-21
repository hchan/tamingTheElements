/** Pending PC check jobs per builder worktree, parsed from each `.claude/worktrees/<name>/.scratch/cb.log` (pure parser + tolerant reader). */
import { appendFileSync, existsSync, readdirSync, readFileSync } from 'node:fs';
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

/**
 * Lines for every worktree under `worktreesDir` with a submitted check; unreadable or missing logs are skipped.
 * With `seenFile`, a DONE row prints once: its key (`name job exit`) is appended there and later calls skip it; RUNNING rows always print.
 */
export function worktreeCheckLines(worktreesDir: string, seenFile?: string): string[] {
  if (!existsSync(worktreesDir)) return [];
  let seen = new Set<string>();
  if (seenFile) { try { seen = new Set(readFileSync(seenFile, 'utf8').split('\n')); } catch { /* none yet */ } }
  const out: string[] = [];
  for (const name of readdirSync(worktreesDir).sort()) {
    try {
      const c = parseCheckLog(readFileSync(join(worktreesDir, name, '.scratch', 'cb.log'), 'utf8'));
      if (!c) continue;
      if (seenFile && c.state === 'done') {
        const key = `${name} ${c.job} ${String(c.exit)}`;
        if (seen.has(key)) continue;
        appendFileSync(seenFile, `${key}\n`);
        seen.add(key);
      }
      out.push(worktreeCheckLine(name, c));
    } catch { /* no log */ }
  }
  return out;
}

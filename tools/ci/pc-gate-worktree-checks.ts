/** Pending PC check jobs per builder worktree, parsed from each `.claude/worktrees/<name>/.scratch/cb.log` (pure parser + tolerant reader). */
import { appendFileSync, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

export type WorktreeCheck = { state: 'running' | 'done'; job: string; sha: string; exit?: number; stale?: boolean };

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

export const STALE_CHECK_MS = 24 * 3600 * 1000;

/** Pure: a RUNNING check is stale when older than 24 h. Age comes from the `raw-YYYYMMDD-HHMMSS` job id (local time), else `fallbackMs` (file mtime). */
export function isStaleCheck(job: string, nowMs: number, fallbackMs?: number): boolean {
  const m = /^raw-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})/.exec(job);
  const at = m ? new Date(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!, +m[6]!).getTime() : fallbackMs;
  return at !== undefined && nowMs - at > STALE_CHECK_MS;
}

/** One line per worktree: `pc-gate: worktree <name>: check RUNNING job <id> for <sha>` or `DONE <n>`. */
export function worktreeCheckLine(name: string, c: WorktreeCheck): string {
  const what = c.state === 'running' ? (c.stale ? 'STALE (>24h, not collected)' : 'RUNNING') : `DONE ${String(c.exit)}`;
  return `pc-gate: worktree ${name}: check ${what} job ${c.job} for ${c.sha}`;
}

/**
 * Lines for every worktree under `worktreesDir` with a submitted check; unreadable or missing logs are skipped.
 * With `seenFile`, a DONE or STALE row prints once: its key (`name job exit`) is appended there and later calls skip it; RUNNING rows always print.
 */
export function worktreeCheckLines(worktreesDir: string, seenFile?: string, nowMs: number = Date.now()): string[] {
  if (!existsSync(worktreesDir)) return [];
  let seen = new Set<string>();
  if (seenFile) { try { seen = new Set(readFileSync(seenFile, 'utf8').split('\n')); } catch { /* none yet */ } }
  const out: string[] = [];
  for (const name of readdirSync(worktreesDir).sort()) {
    try {
      const log = join(worktreesDir, name, '.scratch', 'cb.log');
      const c = parseCheckLog(readFileSync(log, 'utf8'));
      if (!c) continue;
      if (c.state === 'running' && isStaleCheck(c.job, nowMs, statSync(log).mtimeMs)) c.stale = true;
      if (seenFile && (c.state === 'done' || c.stale)) {
        const key = `${name} ${c.job} ${c.stale ? 'stale' : String(c.exit)}`;
        if (seen.has(key)) continue;
        appendFileSync(seenFile, `${key}\n`);
        seen.add(key);
      }
      out.push(worktreeCheckLine(name, c));
    } catch { /* no log */ }
  }
  return out;
}

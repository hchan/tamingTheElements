/**
 * Cancel attribution: every PC job cancel appends one line (time, caller, reason, job id) to `<status dir>/cancels.jsonl`, so a job that
 * ends cancelled (exit 130, SIGTERM) can name who asked. Advisory: a write failure never breaks the cancel. Node built-ins only.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { spawnSync } from 'node:child_process';

export const CANCELS_FILE = 'cancels.jsonl';

export interface CancelRecord { at: string; caller: string; reason: string; rawId: string }

/** Who is calling: TTE_CANCEL_CALLER wins, else the entry script name plus the owner id and pid. */
export function callerOf(env: Readonly<Record<string, string | undefined>>, argv1: string | undefined, owner: string, pid: number): string {
  const named = env['TTE_CANCEL_CALLER']?.trim();
  if (named) return named;
  return `${argv1 ? basename(argv1) : 'unknown'} (owner ${owner}, pid ${String(pid)})`;
}

/** The tte-gate dir next to the repo's git common dir; undefined outside a repo. */
export function cancelDirOf(cwd: string): string | undefined {
  const r = spawnSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd, encoding: 'utf8', timeout: 10_000 });
  return r.status === 0 ? join(r.stdout.trim(), 'tte-gate') : undefined;
}

export function recordCancel(dir: string, rec: CancelRecord): void {
  try {
    mkdirSync(dir, { recursive: true });
    appendFileSync(join(dir, CANCELS_FILE), `${JSON.stringify(rec)}\n`);
  } catch { /* advisory */ }
}

export function readCancels(dir: string): CancelRecord[] {
  const f = join(dir, CANCELS_FILE);
  if (!existsSync(f)) return [];
  const out: CancelRecord[] = [];
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    try {
      const r = JSON.parse(line) as CancelRecord;
      if (typeof r.rawId === 'string' && typeof r.caller === 'string') out.push(r);
    } catch { /* torn line */ }
  }
  return out;
}

/** One printable line for the newest cancel of rawId, or undefined when none was recorded (then the cancel came from outside every tool here). */
export function attributionLine(dir: string, rawId: string): string | undefined {
  const r = readCancels(dir).filter((c) => c.rawId === rawId).pop();
  return r ? `cancelled by ${r.caller} at ${r.at}: ${r.reason} (job ${r.rawId})` : undefined;
}

/** Used when an exit 130 / SIGTERM has no record: says so instead of staying silent. */
export const UNATTRIBUTED = 'no cancel recorded by any tool in this repo (pueue kill, WSL restart or another clone cancelled it)';


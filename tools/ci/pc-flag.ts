/**
 * Reachable flag (idea pc-reachable-flag-for-builders). `pc:probe` writes one tiny file next to the probe cache
 * (gitignored git dir, shared by all worktrees): `{reachable, at, key?}`. The e2e router and `gate:fast` read it before
 * queueing PC-routed work, so a builder learns "PC down" at once (exit 94) instead of after a long wait.
 * Only a FRESH unreachable flag stops a run; a missing, stale, other-alias or reachable flag changes nothing.
 * The file holds no host, address, user or alias (only the alias hash the probe cache already uses).
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** Short on purpose (was 600, then 90): equals DOWN_TTL_SEC in pc-probe.ts (the probe cache's down entry, 15 s), so one
 * false "down" probe blocks gates no longer than the cache would. Local constant: keep in step by hand. */
export const FLAG_TTL_SEC = 15;
export const EXIT_FLAG_PC_DOWN = 94;

export interface Flag {
  reachable: boolean;
  at: number;
  key?: string;
}

export const flagFileFor = (cacheFile: string): string => join(dirname(cacheFile), 'tte-pc-reachable.json');

export function writeFlag(file: string, f: Flag): void {
  try {
    mkdirSync(dirname(file), { recursive: true });
    const tmp = `${file}.${String(process.pid)}.tmp`;
    writeFileSync(tmp, `${JSON.stringify(f)}\n`);
    renameSync(tmp, file);
  } catch {
    /* best effort */
  }
}

/** `PC down (probe 3 min ago)` and exit 94 when the flag says unreachable and is fresh; otherwise undefined. */
export function flagVerdict(file: string, now: number, key?: string, ttlSec = FLAG_TTL_SEC): { code: number; line: string } | undefined {
  try {
    const f = JSON.parse(readFileSync(file, 'utf8')) as Flag;
    if (f.reachable !== false || typeof f.at !== 'number') return undefined;
    if (now - f.at > ttlSec * 1000 || f.at > now + 5000) return undefined;
    if (key !== undefined && f.key !== undefined && f.key !== key) return undefined;
    const sec = Math.max(0, Math.round((now - f.at) / 1000));
    const age = sec < 90 ? `${String(sec)} s` : `${String(Math.round(sec / 60))} min`;
    return { code: EXIT_FLAG_PC_DOWN, line: `PC down (probe ${age} ago): not queued; do not fall back to the Mac (owner rule); retry later` };
  } catch {
    return undefined;
  }
}

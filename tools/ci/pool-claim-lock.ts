/** Exclusive mkdir lock around the pool:check claim read-modify-write, so two concurrent claims cannot both win the sim slot or a shared file. */
import { mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** A lock directory older than this is stale even when its pid looks alive (the holder only keeps it for milliseconds). */
export const LOCK_STALE_MS = 30_000;
/** Longest a claimer waits for the lock before giving up. */
export const LOCK_WAIT_MS = 20_000;

const pidAlive = (pid: number): boolean => {
  try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === 'EPERM'; }
};

/** True when the lock dir has a dead holder pid or is older than `LOCK_STALE_MS`. A dir with no pid yet counts only by age. */
export function lockIsStale(dir: string, now: number): boolean {
  try {
    if (now - statSync(dir).mtimeMs > LOCK_STALE_MS) return true;
    const pid = Number(readFileSync(join(dir, 'pid'), 'utf8'));
    return Number.isInteger(pid) && pid > 0 && !pidAlive(pid);
  } catch { return false; }
}

const nap = (ms: number): void => { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); };

/** Runs `fn` while holding `<root>/claims.lock`. Throws if the lock cannot be had within `waitMs`. */
export function withClaimLock<T>(root: string, fn: () => T, waitMs: number = LOCK_WAIT_MS, rand: () => number = Math.random): T {
  mkdirSync(root, { recursive: true });
  const dir = join(root, 'claims.lock');
  const start = Date.now();
  for (;;) {
    try {
      mkdirSync(dir);
      break;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
    }
    if (lockIsStale(dir, Date.now())) {
      // rename is atomic: only one recoverer moves the stale dir away; the rest fail and retry mkdir.
      const gone = `${dir}.stale-${String(process.pid)}-${String(Date.now())}`;
      try { renameSync(dir, gone); rmSync(gone, { recursive: true, force: true }); } catch { /* another recoverer won */ }
      continue;
    }
    if (Date.now() - start > waitMs) throw new Error(`claim lock ${dir} busy for ${String(waitMs)} ms`);
    nap(5 + Math.floor(rand() * 20));
  }
  try {
    writeFileSync(join(dir, 'pid'), String(process.pid));
    return fn();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

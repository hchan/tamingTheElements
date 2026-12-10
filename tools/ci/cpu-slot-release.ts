/**
 * Early release of the cpu-slot lease by the gate child (gate-fast-cpu-slot-pc-wait-release). cpu-slot.ts exports the slot it took
 * (TTE_CPU_SLOT_NAME, _ROOT, _PID = the cpu-slot process that owns the lock); gate:fast calls this once its local CPU work is
 * done and it only waits on a PC job, so waiting gates are not starved by a holder at 0% CPU. Safe to call twice or without a slot.
 */
import { releaseLock } from './gate-locks';

type Env = Readonly<Record<string, string | undefined>>;

export const SLOT_ENV = { name: 'TTE_CPU_SLOT_NAME', root: 'TTE_CPU_SLOT_ROOT', pid: 'TTE_CPU_SLOT_PID' } as const;

/** Releases the parent's slot named in env; true when an env slot was named (the release itself is a no-op if already gone). */
export function releaseCpuSlotFromEnv(env: Env = process.env, release: typeof releaseLock = releaseLock): boolean {
  const name = env[SLOT_ENV.name];
  const root = env[SLOT_ENV.root];
  const rawPid = env[SLOT_ENV.pid];
  if (!name || !root || rawPid === undefined || !/^[0-9]+$/.test(rawPid)) return false;
  const pid = Number(rawPid);
  if (!Number.isSafeInteger(pid) || pid <= 0) return false;
  try { release({ root }, name, pid); } catch { /* best effort: the owning cpu-slot releases at exit anyway */ }
  return true;
}

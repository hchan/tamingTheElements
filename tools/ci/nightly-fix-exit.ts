/**
 * Exit guard of the nightly fix loop (owner 2026-12-01: a silent check counts as a red). Every way `nightly-fix.ts run` can end must leave
 * tte-gate/nightly-fix-status.json behind: an early return, a thrown error, a signal, the process exiting. `ensureFixStatus` is the one
 * place that writes the fallback (reason, pushed:false, the tested sha when known); it writes nothing when this run already recorded a
 * status, when the night is green (a green night writes none, as nothingToFix), or when the status on disk is this sha's earlier one.
 */
import { readStatus } from './nightly-e2e';
import type { FixDeps } from './nightly-fix-types';
import { readFixStatus, writeFixStatus } from './nightly-fix-state';

export type EnsureResult = 'written' | 'present' | 'failed';

/**
 * Writes a `needs-human` status with `reason` unless one at or after `since` exists. Returns 'written', 'present' (nothing needed) or
 * 'failed' (the write threw: a stderr line names the dir and the error). Never throws.
 */
export function ensureFixStatus(d: FixDeps, since: string, reason: string): EnsureResult {
  try {
    const st = readStatus(d.statusDir);
    if (st?.state === 'pass') return 'present';
    const fx = readFixStatus(d.statusDir);
    if (fx && fx.finishedAt >= since) return 'present';
    if (fx && st && fx.sha === st.sha) return 'present'; // this sha was handled by an earlier run; its status stands
    writeFixStatus(d, st?.sha ?? '', [], false, [reason], 'needs-human');
    return 'written';
  } catch (e) {
    d.err(`nightly:fix: could not write fallback status in ${d.statusDir}: ${e instanceof Error ? e.message : String(e)}\n`);
    return 'failed';
  }
}

interface ProcLike {
  on(ev: string, fn: (...a: never[]) => void): unknown;
  exit(code?: number): never;
}

const SIGNALS: readonly [string, number][] = [['SIGTERM', 143], ['SIGINT', 130], ['SIGHUP', 129]];

/**
 * Process-level net for the CLI entry: SIGTERM/SIGINT/SIGHUP and a plain `exit` (uncaught error, process.exit) write the fallback status.
 * Node runs a signal handler only once the current synchronous child call returns; a SIGKILL cannot be caught at all (the next run's
 * lease reclaim and nightly:diagnose cover that). Returns the `since` stamp used.
 */
export function installExitGuard(d: FixDeps, proc: ProcLike = process as unknown as ProcLike): string {
  const since = d.now().toISOString();
  for (const [sig, code] of SIGNALS) {
    proc.on(sig, () => {
      ensureFixStatus(d, since, `fix loop killed by ${sig} before it finished`);
      proc.exit(code);
    });
  }
  proc.on('exit', (code: number) => {
    if (code !== 0) ensureFixStatus(d, since, `fix loop exited with code ${String(code)} without a status`);
  });
  return since;
}

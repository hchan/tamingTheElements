/** Pure-ish helpers split out of nightly-e2e.ts (status file IO, router output, tier specs, collect verdict). Re-exported there, so callers import from nightly-e2e. */
import { existsSync, mkdirSync, readFileSync, statfsSync, writeFileSync } from 'node:fs';
import { freemem } from 'node:os';
import { join } from 'node:path';
import { importantFiles, loadInputs, restFiles } from './e2e-nightly-set';
import { STOPPED_FOLLOWING } from './e2e-route-remote';
export { collectRestamp, spawnRun } from './e2e-restamp';
export { tierSpecEnv } from './nightly-e2e-flags';
import { exitToResult } from './exit-result';
import { loadKnownRed } from './known-red';
import { redact } from './redact';
import type { Verdict } from './result';
import { appendHistory, parseResults, reclassifyStatus, reconcileStatus, validateStatus, type KnownRed, type NightlyStatus, type NightlyTier } from './nightly-status';

export const statusPath = (dir: string): string => join(dir, 'nightly-status.json');
export const historyPath = (dir: string): string => join(dir, 'nightly-history.jsonl');
export function readStatus(dir: string, known?: readonly KnownRed[]): NightlyStatus | undefined {
  try {
    const st = validateStatus(JSON.parse(readFileSync(statusPath(dir), 'utf8')) as unknown);
    if (!st) return undefined;
    let results;
    try {
      results = parseResults(JSON.parse(readFileSync(join(dir, 'nightly-results.json'), 'utf8')) as unknown);
    } catch {
      results = undefined;
    }
    const rec = reconcileStatus(st, results);
    return known ? reclassifyStatus(rec, known) : rec;
  } catch {
    return undefined;
  }
}

/** Exit code of `collect` when nightly-status.json exists but cannot be parsed or fails validation (distinct from 0 = nothing to collect and 2 = usage; a pending PC run may be lost). */
export const COLLECT_CORRUPT_STATUS = 5;

/** Why the status file is unusable ('' when it is missing or fine). A missing file is "no status", not corruption. */
export function statusProblem(dir: string): string {
  const p = statusPath(dir);
  if (!existsSync(p)) return '';
  try {
    return validateStatus(JSON.parse(readFileSync(p, 'utf8')) as unknown) ? '' : 'not a valid nightly status';
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

export function writeStatus(dir: string, s: NightlyStatus): void {
  mkdirSync(dir, { recursive: true });
  writeFileSync(statusPath(dir), redact(`${JSON.stringify(s, null, 2)}\n`));
  const hp = historyPath(dir);
  const old = existsSync(hp) ? readFileSync(hp, 'utf8').split('\n').filter(Boolean) : [];
  writeFileSync(hp, `${appendHistory(old, s).join('\n')}\n`);
}

export function ranOnLine(text: string): string {
  const lines = text.split('\n').filter((l) => l.startsWith('e2e ran on:'));
  return (lines[lines.length - 1] ?? '').slice('e2e ran on:'.length).trim();
}

/** Spec paths of a tier for the router; undefined for the full suite. */
export function tierSpecs(tier: NightlyTier): string[] | undefined {
  if (tier === 'full') return undefined;
  const i = loadInputs();
  return (tier === 'important' ? importantFiles(i) : restFiles(i)).map((f) => `tests/e2e/${f}`);
}

export const SUBMIT_TAIL_LINES = 20;

/** Last SUBMIT_TAIL_LINES non-empty lines of the router's output, each through redact(). */
export function routerTail(text: string): string[] {
  return text.split('\n').map((l) => l.trimEnd()).filter(Boolean).slice(-SUBMIT_TAIL_LINES).map((l) => redact(l));
}

/** Evidence verdict of a collected run (shadow): pass/red as stated; a run with no report is infra-lost or not-run by its exit code (exitToResult), never blindly not-run. */
export function collectVerdict(state: string, exit: number | null): Verdict {
  if (state === 'pass') return 'ok';
  if (state === 'red') return 'red';
  const v = exit === null ? 'not-run' : exitToResult(exit).verdict;
  return v === 'infra-lost' ? 'infra-lost' : 'not-run';
}

/** Free RAM (MB) and disk (GB) of the repo's volume; the disk field is left out when unreadable. */
export function freeResources(repo: string): { freeRamMb: number; freeDiskGb?: number } {
  const freeRamMb = freemem() / 1048576;
  try {
    const f = statfsSync(repo);
    return { freeRamMb, freeDiskGb: (f.bavail * f.bsize) / 1073741824 };
  } catch {
    return { freeRamMb };
  }
}

/** The current known-red list, or undefined when known-red.json is unreadable (callers keep the stored classification). */
export function knownRedOrUndefined(repo: string): KnownRed[] | undefined {
  try {
    return loadKnownRed(repo);
  } catch {
    return undefined;
  }
}

/** True (and says so) when the collect itself was stopped while the PC job goes on: the run stays pending for the next collect. */
export function stoppedFollowing(r: { readonly code: number; readonly stderr: string }, rawId: string, out: (s: string) => void): boolean {
  if (r.code !== 130 || !r.stderr.includes(`${STOPPED_FOLLOWING} ${rawId}`)) return false;
  out(`nightly: collect was stopped; ${rawId} goes on running and stays pending\n`);
  return true;
}

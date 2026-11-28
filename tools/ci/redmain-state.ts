/**
 * Red-main state and revert policy (always-5 S18). Pure: no git, no claude, no clock reads (`now` is passed in).
 * `decide()` turns a PC-gate verdict plus what is known about the culprit into one of none | bisect | fix | revert |
 * needs-human. The revert fence is `neverRevert()`; the opt-in switch is a `.on` file (never enabled by default).
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { acquireLock, makeOwner, releaseLock, type GateLockOptions } from './gate-locks';
import { type KnownRedEntry } from './known-red';
import { inNightlyWindow, type PcGateStatus } from './pc-gate-logic';
import { classify } from './risk-paths';

export const MAX_ROUNDS = 3;
export const FIXER_FAILED_ROUNDS_FOR_REVERT = 2;
export const REDMAIN_LOCK = 'redmain';
export const NIGHTLY_LOCK = 'nightly-fix';
/** Opt-in switch file (relative to the repo root). Absent = the red-main loop does nothing. */
export const ENABLE_FILE = '.claude/red-main.on';

export type RedmainAction = 'none' | 'bisect' | 'fix' | 'revert' | 'needs-human';
export type RedmainDecision = { action: RedmainAction; reason: string };

/** What the bisect found about the merge that turned main red. */
export type Culprit = {
  sha: string;
  subject: string;
  /** Files the merge changed versus its first parent. */
  paths: readonly string[];
  /** True when the culprit is itself a revert commit (no revert-of-revert). */
  isRevert: boolean;
  /** True when the merge came from the nightly fixer or from redmain itself. */
  fromAutomation: boolean;
  /** One WP merge (a --no-ff merge of one branch), not a loose commit or a range. */
  singleMerge: boolean;
  /** Culprit alone is green on last-green: two WPs collide, so fix forward. */
  interacting: boolean;
  /** `git revert -m 1` applies cleanly. */
  revertApplies: boolean;
};

export type DecideInput = {
  status: Pick<PcGateStatus, 'state' | 'failed' | 'lastGreenSha'>;
  known: readonly KnownRedEntry[];
  now: Date;
  /** redmain.lock or nightly-fix.lock currently held by someone else. */
  redmainLockHeld: boolean;
  nightlyLockHeld: boolean;
  /** Undefined until the bisect ran. */
  culprit?: Culprit;
  /** Rounds already spent on this red. */
  rounds: number;
  fixerFailedRounds: number;
  /** Fixer made no progress (same diff twice). */
  noProgress: boolean;
  /** build/typecheck/lint/depcruise red, a P0/P1 e2e, or more than one failing file. */
  blocking: boolean;
};

const norm = (f: string): string => f.replace(/\\/g, '/').replace(/^\.\//, '');
const base = (f: string): string => norm(f).split('/').pop() ?? f;

/** A failed file/step is known when any open known-red entry names it (e2e by spec basename, unit by repo path). */
export function isKnownFailure(known: readonly KnownRedEntry[], failed: string): boolean {
  return known.some((e) =>
    e.status !== 'fixed' && (e.kind === 'unit' ? norm(e.file) === norm(failed) : base(e.file) === base(failed)));
}

/** Paths that must never be auto-reverted: the risk-path fence (src/core, goldens, balance, net, tools/ci, .claude, package.json, ...). */
export function neverRevert(paths: readonly string[]): string | null {
  const v = classify(paths);
  return v.risk === 'risky' ? v.reason : null;
}

export function decide(i: DecideInput): RedmainDecision {
  const none = (reason: string): RedmainDecision => ({ action: 'none', reason });
  const human = (reason: string): RedmainDecision => ({ action: 'needs-human', reason });
  if (i.status.state !== 'red') return none(`gate state ${i.status.state ?? 'unknown'} is not a red verdict`);
  const unknown = i.status.failed.filter((f) => !isKnownFailure(i.known, f));
  if (unknown.length === 0) return none('every failure is a known red');
  if (inNightlyWindow(i.now)) return none('nightly window 22:30-07:00 belongs to the nightly fixer');
  if (i.nightlyLockHeld) return none('nightly-fix lock held');
  if (i.redmainLockHeld) return none('a red-main run is already active');
  if (i.rounds >= MAX_ROUNDS) return human(`${i.rounds} rounds spent, cap ${MAX_ROUNDS}`);
  const c = i.culprit;
  if (!c) {
    return i.status.lastGreenSha ? { action: 'bisect', reason: 'find the offending merge since last green' } : human('no last-green sha to bisect from');
  }
  const fence = neverRevert(c.paths);
  if (fence) return human(`culprit touches a fenced path (${fence})`);
  if (c.isRevert) return human('culprit is a revert commit (revert-of-revert refused)');
  if (c.fromAutomation) return human('culprit merge came from the nightly fixer or redmain');
  if (!c.singleMerge) return { action: 'fix', reason: 'culprit is not one WP merge, fix forward' };
  if (c.interacting) return { action: 'fix', reason: 'culprit interacts with another change, fix forward' };
  if (!c.revertApplies) return { action: 'fix', reason: 'revert does not apply cleanly, fix forward' };
  if (i.blocking) return { action: 'revert', reason: 'blocking red from one WP merge' };
  if (i.fixerFailedRounds >= FIXER_FAILED_ROUNDS_FOR_REVERT) return { action: 'revert', reason: `fixer failed ${i.fixerFailedRounds} rounds` };
  if (i.noProgress) return { action: 'revert', reason: 'fixer made no progress' };
  return { action: 'fix', reason: 'non-blocking red, fix forward' };
}

/** Subject of the revert commit: `Revert <WP subject> (<WP id>, red-main)`. */
export function revertSubject(mergeSubject: string): string {
  const m = /^Merge (.*?)(?: \(([^()]+)\))?$/.exec(mergeSubject.trim());
  const what = m?.[1] ?? mergeSubject.trim();
  const id = m?.[2];
  return `Revert ${what} (${id ? `${id}, ` : ''}red-main)`;
}

/** Git argv lists, run in order, for the new revert commit (a NEW commit on the current branch, never a history rewrite). */
export function revertArgvs(mergeSha: string, subject: string): string[][] {
  return [['revert', '-m', '1', '--no-commit', mergeSha], ['commit', '-m', subject]];
}

export function redmainEnabled(root: string): boolean {
  return existsSync(join(root, ENABLE_FILE));
}

/** One red-main run at a time. Returns a release function, or null when held. */
export function acquireRedmain(lockRoot: string, cmd: string, opts: Partial<GateLockOptions> = {}): (() => void) | null {
  const o: GateLockOptions = { root: lockRoot, ...opts };
  if (!acquireLock(o, REDMAIN_LOCK, makeOwner(cmd))) return null;
  return () => releaseLock(o, REDMAIN_LOCK);
}

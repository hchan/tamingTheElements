/**
 * Pure push-status helpers split out of nightly-push.ts (no behaviour change): the `PushStatus` type, its reason/early-exit/describe
 * helpers and the status file read/path/ledger append. nightly-push.ts re-exports everything here, so importers keep their path.
 * Tests: tests/repo/nightly-push.test.ts.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describePcGate, PUSH_EXEMPT_RED_CLASSES, type PcGateNote } from './nightly-pc-gate';
import type { NightVerdict } from './nightly-push-history';
import type { PushReadMode } from './nightly-push-source';
import { appendRunSafe } from './run-ledger-safe';

export interface PushStatus {
  readonly schema: 1;
  readonly verdict: NightVerdict;
  readonly sha: string;
  /** The sha gated and (when pushed) pushed; differs from `sha` (the e2e-tested run) when the tip is pushed instead. */
  readonly pushedSha?: string;
  readonly pushed: boolean;
  readonly blockers: readonly string[];
  /** Commits after the e2e-tested sha: they stayed local, or went out with the push when `pushedSha` differs from `sha`. 0 when main is the tested sha. */
  readonly untestedLocal?: number;
  /** Last lines of the failed `gate:commit` output (what went red), so a blocked night explains itself. */
  readonly gateTail?: readonly string[];
  /** Every failing vitest test line and location of the failed gate:commit (the tail keeps only the last lines); see nightly-gate-fails.ts. */
  readonly gateFails?: readonly string[];
  readonly finishedAt: string;
  /** One line saying why the night ended as it did ('pushed' or the first blocker); written on every exit path, early ones included. */
  readonly reason?: string;
  /** What the PC gate says about the pushed sha (note only: never changes a push decision). */
  readonly pcGate?: PcGateNote;
  /** One line when a PC gate red exists but did not block (flaky or outside the push range): red class, frozen sha, "not blocking". */
  readonly gateNote?: string;
  /** Which history views fed the PC-blocker read: mode, a fallback reason when the ledger was unavailable, and the `push source:` lines. */
  readonly readSource?: { readonly mode: PushReadMode; readonly fallback?: string; readonly diff: readonly string[] };
  /** The push slot (23:00, 02:00, 05:00 local) that made this attempt (tools/ci/push-slot.ts); absent for the legacy 02:00 chain. */
  readonly slot?: PushSlot;
}
export type PushSlot = '23' | '02' | '05';
/** Where a push attempt runs its gate and which slot it records (defaults: the nightly worktree, no slot). */
export interface PushRunOpts { readonly wtRel?: string; readonly slot?: PushSlot }

/**
 * Note for a PC gate red that does not block the push (flaky class, or its sha outside the push range: not a descendant of origin/main
 * up to `tested`). Undefined when the gate is not red or the red blocks. Note only; never changes a push decision. Pure given `isAncestor`.
 */
export function gateRedNote(pc: { state?: string | null; sha?: string | null; redClass?: { verdict?: string } | null } | undefined, tested: string, isAncestor: (a: string, b: string) => boolean): string | undefined {
  if (!pc || pc.state !== 'red' || typeof pc.sha !== 'string' || pc.sha === '') return undefined;
  const cls = typeof pc.redClass?.verdict === 'string' ? pc.redClass.verdict : 'unclassed';
  const sha = pc.sha.slice(0, 7);
  if (PUSH_EXEMPT_RED_CLASSES.includes(cls)) return `PC gate red class ${cls}, frozen at ${sha}: not blocking`;
  const inRange = tested !== '' && (pc.sha === tested || isAncestor(pc.sha, tested)) && !isAncestor(pc.sha, 'origin/main');
  return inRange ? undefined : `PC gate red class ${cls}, frozen at ${sha}, out of push range: not blocking`;
}

/** The one-line reason for a push status: `pushed`, else the blockers joined, newlines flattened, capped; never empty. Pure. */
export function pushReason(pushed: boolean, blockers: readonly string[]): string {
  if (pushed) return 'pushed';
  const one = blockers.join('; ').replace(/\s+/g, ' ').trim();
  return (one || 'no reason recorded').slice(0, 300);
}

/** True when no push status from this run exists yet (none, or finished before `notBeforeIso`), so an early exit must write one. Pure. */
export function needsEarlyReason(prev: PushStatus | undefined, notBeforeIso: string): boolean {
  return !prev || prev.finishedAt < notBeforeIso;
}

/** Status for a job that ended before (or without) reaching the push logic: pushed:false with the reason as its only blocker. Pure. */
export function earlyExitStatus(sha: string, reason: string, finishedAt: string, pcGate?: PcGateNote): PushStatus {
  const r = pushReason(false, [reason]);
  return { schema: 1, verdict: 'not-run', sha, pushed: false, blockers: [r], untestedLocal: 0, finishedAt, reason: r, ...(pcGate ? { pcGate } : {}) };
}

/** The blocker for a night whose full run is still pending: its own reason ("still running at ..."), prefixed with the job id; undefined when not pending. Pure. */
export function pendingBlocker(st: { state: string; rawId: string; reason: string } | undefined): string | undefined {
  if (!st || st.state !== 'pending') return undefined;
  return `full run ${st.rawId} still executing: ${st.reason}`;
}

/** Lines of a failed gate:commit kept in the push status. */
export const GATE_TAIL_LINES = 40;

export const pushStatusPath = (dir: string): string => join(dir, 'nightly-push-status.json');

/** Dual-write one 'push' row to the run ledger after a push status write (never throws; the status file stays the source of truth). */
export function appendPushRun(dir: string, s: PushStatus): void {
  appendRunSafe(dir, { runId: `push-${(s.pushedSha ?? s.sha).slice(0, 12)}-${s.finishedAt}${s.slot ? `-${s.slot}` : ''}`, kind: 'push', sha: s.pushedSha ?? s.sha, startedAt: s.finishedAt, endedAt: s.finishedAt, verdict: s.verdict, code: 0, pushed: s.pushed, blockers: [...s.blockers], reason: s.reason ?? '', logRef: 'nightly-push-status.json', ...(s.slot ? { slot: s.slot } : {}) });
}

/** The pushed sha when it is NOT the e2e-tested one (the tip or a newer gate green went out after gate:commit, with no full e2e run); else undefined. Pure. */
export function pushedBeyondTested(s: PushStatus): string | undefined {
  return s.pushed && s.pushedSha && s.pushedSha !== s.sha ? s.pushedSha : undefined;
}

export function describePush(s: PushStatus | undefined): string[] {
  if (!s) return [];
  const beyond = pushedBeyondTested(s);
  const head = `nightly clean push (${s.finishedAt}): ${s.verdict} run at ${s.sha.slice(0, 7)}`;
  const kept = !s.untestedLocal ? [] : [beyond ? `  - ${s.untestedLocal} commit(s) in this push have no full e2e run` : `  - ${s.untestedLocal} untested commit(s) on main stayed local`];
  const gt = s.gateTail ?? [];
  const tail = gt.length ? [`  gate:commit failed on the tested commit; last ${String(gt.length)} output lines:`, ...gt.map((l) => `    | ${l}`)] : [];
  const gf = s.gateFails ?? [];
  const fails = gf.length ? [`  ${String(gf.length)} failing test line(s) in the gate output:`, ...gf.map((l) => `    ! ${l}`)] : [];
  const pc = describePcGate(s.pcGate);
  const rs = s.readSource ? [`  push source: mode ${s.readSource.mode}${s.readSource.fallback ? ` (${s.readSource.fallback})` : ''}`, ...s.readSource.diff.map((l) => `  ${l}`)] : [];
  const what = beyond ? `pushed ${beyond.slice(0, 7)} to origin/main (passed gate:commit; the e2e run is older)` : 'pushed main to origin/main (tested commit)';
  return s.pushed ? [`${head}: ${what}`, ...kept, ...pc, ...rs] : [`${head}: not pushed`, ...s.blockers.map((b) => `  - ${b}`), ...fails, ...tail, ...kept, ...pc, ...rs];
}

export function readPushStatus(dir: string): PushStatus | undefined {
  try {
    const v = JSON.parse(readFileSync(pushStatusPath(dir), 'utf8')) as PushStatus;
    return v.schema === 1 ? v : undefined;
  } catch {
    return undefined;
  }
}

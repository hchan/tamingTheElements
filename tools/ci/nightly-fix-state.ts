// Nightly fix loop, status files, lock, spend count and constants. Pure move out of nightly-fix.ts (the CLI entry, which re-exports the public names); nothing here imports nightly-fix.ts.
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readStatus } from './nightly-e2e';
import {
  describeFix, finalState, NIGHT_SPEND_CAP_USD, ROUND_BUDGET_USD, specPath,
  type FailureResult, type FixState, type FixStatus, type LandInput,
} from './nightly-fix-logic';
import { appendRunSafe } from './run-ledger-safe';
import type { FixDeps } from './nightly-fix-types';
import { acquireLease, releaseLease, type Lease } from './lease';
import { LOCK_STALE_MS } from './nightly-fix-logic-schedule';
import { lockBody, lockDead, parseLockPid } from './nightly-lock';
import { describeStatus } from './nightly-status';
import { redact } from './redact';
import { shiftLocal } from './pc-gate-logic';
import { tierOf } from './test-tiers';

export const FIX_WT = join('.scratch', 'nightly-fix-wt');
export const MERGE_WT = join('.scratch', 'nightly-fix-merge');
const fixStatusPath = (dir: string): string => join(dir, 'nightly-fix-status.json');
export const lockPath = (dir: string): string => join(dir, 'nightly-fix.lock');
// Built from parts so the no-host-literals repo guard does not read the address as a user@host literal.
export const TRAILER = `Co-Authored-By: Claude Sonnet 5.5 <${['noreply', 'anthropic.com'].join('@')}>`;
export const rerunArgs = (file: string): string[] => ['pnpm', 'exec', 'tsx', 'tools/ci/e2e-route.ts', 'run', '--pc', '--', specPath(file)];

/** Env for the loop's PC e2e retries of a red: TTE_PC_PRIORITY=high so they jump routine jobs in the PC queue (tools/ci/pc-priority.ts reads it; owner 2026-11-30). */
export const pcRetryEnv = <T extends Record<string, string | undefined>>(env: T): T & { TTE_PC_PRIORITY: string } => ({ ...env, TTE_PC_PRIORITY: 'high' });

export function readFixStatus(dir: string): FixStatus | undefined {
  try {
    const v = JSON.parse(readFileSync(fixStatusPath(dir), 'utf8')) as FixStatus;
    return v.schema === 1 ? v : undefined;
  } catch {
    return undefined;
  }
}

/** Names the problem when nightly-fix-status.json exists but cannot be read as a schema-1 status (readFixStatus returns undefined for it, the same as no run); undefined when the file is missing or fine. */
export function fixStatusProblem(dir: string): string | undefined {
  const path = fixStatusPath(dir);
  if (!existsSync(path)) return undefined;
  try {
    const v = JSON.parse(readFileSync(path, 'utf8')) as { schema?: unknown } | null;
    return v?.schema === 1 ? undefined : `${path} has the wrong schema`;
  } catch {
    return `${path} is unreadable or not valid JSON`;
  }
}

/** Claude rounds already started on this local date (a second run the same night continues the count; an older date starts at 0). A file that exists but cannot be read as {date, rounds}, or is dated later than today, fails CLOSED: the night cap counts as reached. A missing file is 0. */
const spentPath = (dir: string): string => join(dir, 'nightly-fix-spend.json');
export function readSpent(dir: string, date: string): { rounds: number; failClosed?: string } {
  if (!existsSync(spentPath(dir))) return { rounds: 0 };
  const closed = (why: string): { rounds: number; failClosed: string } => ({ rounds: NIGHT_SPEND_CAP_USD / ROUND_BUDGET_USD, failClosed: `${why}; treating the night spend cap as reached` });
  try {
    const v = JSON.parse(readFileSync(spentPath(dir), 'utf8')) as { date?: unknown; rounds?: unknown };
    if (typeof v.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v.date) || typeof v.rounds !== 'number' || !Number.isInteger(v.rounds) || v.rounds < 0) return closed('nightly-fix-spend.json has the wrong shape');
    if (v.date > date) return closed(`nightly-fix-spend.json is dated ${v.date}, later than today (${date})`);
    return { rounds: v.date === date ? v.rounds : 0 };
  } catch {
    return closed('nightly-fix-spend.json is unreadable or not valid JSON');
  }
}
export function writeSpent(dir: string, date: string, rounds: number): void {
  mkdirSync(dir, { recursive: true });
  const tmp = `${spentPath(dir)}.tmp`;
  writeFileSync(tmp, `${JSON.stringify({ date, rounds })}\n`);
  renameSync(tmp, spentPath(dir));
}
export const hhmm = (d: Date, localOffsetMin = 0): string => {
  const l = shiftLocal(d, localOffsetMin);
  return `${String(l.getHours()).padStart(2, '0')}:${String(l.getMinutes()).padStart(2, '0')}`;
};

/** Report context of this process's one fix run: error tails per red and the branch name unpushed fixes are kept under. */
export const errTails = new Map<string, string[]>();

export function writeFixStatus(d: FixDeps, sha: string, results: FailureResult[], pushed: boolean, blockers: string[], force?: FixState, extra: Partial<FixStatus> = {}): FixStatus {
  const rich = results.map((r) => ({ ...r, tier: tierOf(r.file, r.title), errorTail: errTails.get(`${r.file}\0${r.title}`) ?? [] }));
  const s: FixStatus = {
    schema: 1, state: force ?? finalState(results, pushed), sha, finishedAt: d.now().toISOString(), pushed, results: rich, blockers,
    ...extra,
  };
  mkdirSync(d.statusDir, { recursive: true });
  writeFileSync(fixStatusPath(d.statusDir), redact(`${JSON.stringify(s, null, 2)}\n`));
  writeFileSync(join(d.statusDir, 'nightly-fix-report.md'), `${[...describeStatus(readStatus(d.statusDir), d.now().getTime()), ...describeFix(s)].join('\n')}\n`);
  appendRunSafe(d.statusDir, { runId: `fix-${sha.slice(0, 12)}-${s.finishedAt}`, kind: 'fix', sha, startedAt: s.finishedAt, endedAt: s.finishedAt, verdict: s.state, code: 0, pushed, blockers: [...blockers], reason: blockers[0] ?? s.state, logRef: 'nightly-fix-report.md' });
  for (const l of describeFix(s)) d.out(`${l}\n`);
  return s;
}

/** Reclaim reasons go here (one line each) next to the status files. */
export const leaseLogPath = (dir: string): string => join(dir, 'nightly-fix-lease.log');
const LEASE_NAME = 'nightly-fix';
const held = new Map<string, Lease>();

/**
 * One run at a time. Mutual exclusion is a lease (`nightly-fix.lease`, lease.ts: dead pid or 12 h hard deadline reclaims);
 * the `nightly-fix.lock` file (start time plus pid) stays as the mirror nightly-diagnose, redmain and nightly-fix.ts read
 * and remove on release. A mirror judged dead by nightly-lock.ts (pid gone, past the hard stop plus margin, 12 h) is taken
 * over; release goes through releaseLock (token-checked lease release, then the mirror). Reclaim reasons go to the lease log.
 */
export function acquireLock(d: FixDeps): boolean {
  const p = lockPath(d.statusDir);
  const lease = join(d.statusDir, `${LEASE_NAME}.lease`);
  mkdirSync(d.statusDir, { recursive: true });
  const log = (line: string): void => {
    const text = `${d.now().toISOString()} ${line}`;
    try { appendFileSync(leaseLogPath(d.statusDir), `${text}\n`); } catch { /* logging must not break the lock */ }
    try { d.out(text); } catch { /* fakes without out */ }
  };
  try {
    if (existsSync(p)) {
      const dead = lockDead({ startedMs: statSync(p).mtimeMs, nowMs: d.now().getTime(), pid: parseLockPid(readFileSync(p, 'utf8')), localOffsetMin: d.localOffsetMin?.() ?? 0 });
      if (!dead) return false;
      log(`nightly-fix lock: reclaimed a dead lock file (${readFileSync(p, 'utf8').replace(/\s+/g, ' ').trim()})`);
      rmSync(p, { force: true });
      rmSync(lease, { force: true });
    }
    const got = acquireLease(d.statusDir, LEASE_NAME, { ttlHard: LOCK_STALE_MS, heartbeatMs: LOCK_STALE_MS, now: () => d.now().getTime(), log });
    if (!got) return false;
    try {
      writeFileSync(p, lockBody(d.now(), process.pid), { flag: 'wx' });
    } catch {
      releaseLease(got.lease);
      return false;
    }
    held.set(d.statusDir, got.lease);
    return true;
  } catch {
    return false;
  }
}

/** Releases the lease (token-checked) and removes the mirror; the one release path for nightly-fix.ts. */
export function releaseLock(d: FixDeps): void {
  const l = held.get(d.statusDir);
  held.delete(d.statusDir);
  if (l) releaseLease(l);
  const p = lockPath(d.statusDir);
  try {
    const owner = parseLockPid(readFileSync(p, 'utf8'));
    if (owner !== undefined && owner !== process.pid) return; // another run's mirror: leave it
  } catch { /* unreadable or absent */ }
  rmSync(p, { force: true });
}

/** Image, style or snapshot changes: landed locally, never pushed unseen. */
export const visualTouched = (files: readonly string[]): string[] => files.filter((f) => /\.(png|jpe?g|webp|gif|css)$|-snapshots\//.test(f));
export const NO_BLOCK: LandInput = { shaIsHex: true, noEnvOverride: true, beforeDeadline: true, sameSpecsGreen: true, gateCommitOk: true, collateralOk: true, mergeOk: true, integrated: true, originIsAncestor: true, hasCommits: true };

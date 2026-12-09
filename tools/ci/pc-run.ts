/** One pure record per PC result (PcRun): built on the Mac at collect from data the PC job already wrote. No IO, no clock. */
import { classify } from './e2e-result';
import { tierOf, type NightlyStatus, type NightlyTier } from './nightly-status';
import type { StoredStatus } from './pc-gate';
import type { Verdict } from './result';

export const FAILING_MAX = 10;
export type PcRunKind = 'gate' | 'gate-fast' | 'e2e-nightly' | 'e2e-short';
export type PcRunMachine = 'pc' | 'mac';
export type PcRunNext = 'fix' | 'resubmit' | 'report' | 'none';

export interface PcRun {
  runId: string;
  kind: PcRunKind;
  sha: string;
  lastGreenSha: string | null;
  suspect: { from: string | null; to: string; count: number };
  machine: PcRunMachine;
  verdict: Verdict;
  code: number;
  /** file:line of each failing test, at most FAILING_MAX. */
  failing: string[];
  /** Relative to the tte-gate dir. */
  logPath: string | null;
  stage: string | null;
  next: PcRunNext;
  finishedAt: string;
  seenAt?: string;
  briefSlug?: string;
  resolvedBy?: string;
  /** The night was skipped: its sha equals the previous night's tested sha; verdict is that earlier result. */
  skipped?: true;
  /** Nightly e2e rows only: which spec tier the run covered (absent on gate rows). */
  tier?: NightlyTier;
}

/** What the caller knows and this module may not look up: commits in lastGreenSha..sha (git is IO). */
export interface RunContext {
  commitCount?: number;
  logPath?: string | null;
  finishedAt?: string;
  kind?: PcRunKind;
}

const cap = (l: readonly string[]): string[] => l.slice(0, FAILING_MAX);

export function nextFor(verdict: Verdict): PcRunNext {
  if (verdict === 'ok') return 'none';
  if (verdict === 'red') return 'fix';
  if (verdict === 'not-run' || verdict === 'infra-lost') return 'resubmit';
  return 'report';
}

/** A gate:commit (or gate:fast) status. */
export function fromGate(s: StoredStatus, ctx: RunContext = {}): PcRun {
  const verdict: Verdict = s.state === 'pass' ? 'ok' : s.state === 'red' ? 'red' : s.state === 'pending' ? 'usage' : 'not-run';
  const sha = s.sha ?? '';
  return {
    runId: s.jobId ?? s.rawId ?? sha,
    kind: ctx.kind ?? 'gate',
    sha,
    lastGreenSha: s.lastGreenSha,
    suspect: { from: s.lastGreenSha, to: sha, count: verdict === 'red' ? (ctx.commitCount ?? 1) : 0 },
    machine: 'pc',
    verdict,
    code: s.failure?.exitCode ?? (verdict === 'ok' ? 0 : 1),
    failing: verdict === 'red' ? cap(s.failed) : [],
    logPath: ctx.logPath ?? null,
    stage: s.failure?.stage ?? null,
    next: s.state === 'pending' ? 'none' : nextFor(verdict),
    finishedAt: ctx.finishedAt ?? s.updatedAt,
  };
}

/** The nightly full e2e run; non-pass codes classify through e2e-result.ts. */
export function fromNightly(s: NightlyStatus, ctx: RunContext = {}): PcRun {
  const verdict: Verdict = s.state === 'pass' ? 'ok' : s.state === 'red' ? 'red' : s.state === 'pending' ? 'usage' : classify(s.exit ?? 94).verdict;
  return {
    runId: s.rawId,
    kind: ctx.kind ?? 'e2e-nightly',
    sha: s.sha,
    lastGreenSha: null,
    suspect: { from: null, to: s.sha, count: verdict === 'red' ? (ctx.commitCount ?? 1) : 0 },
    machine: 'pc',
    verdict,
    code: s.exit ?? (verdict === 'ok' ? 0 : 1),
    failing: verdict === 'red' ? cap(s.failed.map((t) => (t.line ? `${t.file}:${String(t.line)}` : t.file))) : [],
    logPath: ctx.logPath ?? null,
    stage: null,
    next: s.state === 'pending' ? 'none' : nextFor(verdict),
    finishedAt: ctx.finishedAt ?? s.finishedAt,
    tier: tierOf(s),
  };
}

/** A skipped night (same sha as the previous night's finished run): counts as 'nightly ran' for the overdue alarm; nothing to fix or resubmit. */
export function fromNightlySkip(prev: NightlyStatus, at: string): PcRun {
  const run = fromNightly(prev, { finishedAt: at });
  return { ...run, runId: `skip-${at.slice(0, 10)}-${prev.sha.slice(0, 7)}`, next: 'none', skipped: true };
}

/** A Mac gate row (full darwin gate:commit, or the cpu-slot fallback). Never `next: fix`; born seen so `coord:show` stays quiet. */
export function macRun(i: { kind: PcRunKind; sha: string; verdict: Verdict; code: number; finishedAt: string; runId?: string; stage?: string }): PcRun {
  return {
    runId: i.runId ?? `mac-${i.finishedAt.replace(/[^0-9]/g, '').slice(0, 14)}-${i.kind}-${i.sha.slice(0, 7)}`,
    kind: i.kind,
    sha: i.sha,
    lastGreenSha: null,
    suspect: { from: null, to: i.sha, count: 0 },
    machine: 'mac',
    verdict: i.verdict,
    code: i.code,
    failing: [],
    logPath: null,
    stage: i.stage ?? null,
    next: 'none',
    finishedAt: i.finishedAt,
    seenAt: i.finishedAt,
  };
}

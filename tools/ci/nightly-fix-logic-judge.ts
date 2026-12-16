// Nightly fix loop, classifying reds, judging runs, no-progress detection. Pure move out of nightly-fix-logic.ts (which re-exports it); no fs, git, clock or claude here.
import { parseResults, unrecordedFailures, type KnownRed, type Results, type TestRef } from './nightly-status';
import type { Tier } from './test-tiers';
import type { FailureResult } from './nightly-fix-logic-types';
import { sameRef, specPath } from './nightly-fix-logic-paths';
import { STOP_EXITS } from './nightly-fix-logic-schedule';
import type { ChildResult } from './nightly-fix-logic-types';
import { redact } from './redact';

export interface FullRunVerdict {
  /** Unrecorded reds that were not red in the nightly before the fix: caused by the fix (collateral), block the push. */
  readonly newReds: TestRef[];
  /** Unrecorded reds that were already red in the nightly: still-open failures, never block the push. */
  readonly remaining: TestRef[];
}
/** Judge a full re-run: flaky (passed on retry) and known-red never count; a red absent from the pre-fix nightly is new. */
export function judgeFullRun(r: Results, baseline: readonly TestRef[], known: readonly KnownRed[]): FullRunVerdict {
  const reds = unrecordedFailures(r.failed, known);
  return { newReds: reds.filter((t) => !baseline.some((b) => sameRef(b, t))), remaining: reds.filter((t) => baseline.some((b) => sameRef(b, t))) };
}
/** Count of tests (expected, unexpected, flaky) in a Playwright JSON whose spec file is one of `files` (matched by basename). */
function testsInFiles(json: unknown, files: readonly string[]): number {
  const names = new Set(files.map((f) => f.split('/').pop() ?? f));
  type Node = { file?: string; specs?: { file?: string; tests?: { status?: string }[] }[]; suites?: Node[] };
  let n = 0;
  const walk = (s: Node, file: string): void => {
    const f = s.file ?? file;
    for (const spec of Array.isArray(s.specs) ? s.specs : []) {
      const name = (spec.file ?? f).split('/').pop() ?? '';
      if (names.has(name)) n += (spec.tests ?? []).filter((t) => t.status === 'expected' || t.status === 'unexpected' || t.status === 'flaky').length;
    }
    for (const c of Array.isArray(s.suites) ? s.suites : []) walk(c, f);
  };
  for (const s of Array.isArray((json as { suites?: unknown } | null)?.suites) ? ((json as { suites: Node[] }).suites) : []) walk(s, '');
  return n;
}
/** Why a full re-run cannot be trusted ('' = complete): fewer specs than the pre-fix nightly, an interrupted run, or more skipped tests than before. */
export function fullRunIncomplete(post: unknown, r: Results, pre: unknown, subset?: readonly string[]): string {
  const stats = (j: unknown): { skipped: number; interrupted: number } => {
    const s = ((j ?? {}) as { stats?: { skipped?: unknown; interrupted?: unknown } }).stats ?? {};
    return { skipped: typeof s.skipped === 'number' ? s.skipped : 0, interrupted: typeof s.interrupted === 'number' ? s.interrupted : 0 };
  };
  const p = parseResults(pre);
  let before = p.passed + p.failed.length + p.flaky.length;
  let after = r.passed + r.failed.length + r.flaky.length;
  // A confirming run of a file subset (the important set) is compared with the pre-fix nightly's tests in those same files only.
  if (subset) {
    before = testsInFiles(pre, subset);
    after = testsInFiles(post, subset);
  }
  if (after < before) return `${String(after)} specs ran${subset ? ` in the ${String(subset.length)} covered files` : ''}, the pre-fix nightly had ${String(before)}`;
  if (stats(post).interrupted > 0) return 'the run was interrupted';
  if (stats(post).skipped > stats(pre).skipped) return `skipped tests rose from ${String(stats(pre).skipped)} to ${String(stats(post).skipped)}`;
  return '';
}
/** Next fix cycle chases only a red whose earlier fix did not hold (outcome fixed): flaky, known-red, needs-human and unfixed specs are never chased. */
export function retargets(v: FullRunVerdict, results: readonly FailureResult[]): TestRef[] {
  return v.remaining.filter((t) => results.some((r) => r.outcome === 'fixed' && sameRef(r, t)));
}

// ---- classify before fixing: dedupe, retry once, tier ----
export type RedClass = 'flaky-on-retry' | 'real' | 'p2-record' | 'unclassified';
export interface ClassifiedRed extends TestRef {
  readonly tier: Tier;
  readonly cls: RedClass;
  readonly reason: string;
}
/** The one retry of the unrecorded reds on the PC: it ran (Playwright JSON of the retry), or the router stopped (89/94/95/96, signal, timeout, no results). */
export type RetryOutcome = { readonly kind: 'ran'; readonly json: unknown } | { readonly kind: 'stopped'; readonly reason: string };
const refKey = (t: TestRef): string => `${t.file.split('/').pop() ?? t.file}\0${t.title}`;
/** One entry per file+title (the same test under several viewport projects is one red). */
export function dedupeRefs<T extends TestRef>(refs: readonly T[]): T[] {
  const seen = new Set<string>();
  return refs.filter((t) => !seen.has(refKey(t)) && !!seen.add(refKey(t)));
}
/** Per distinct red: passed on the retry -> flaky-on-retry; failed -> real (P0/P1) or p2-record (P2, report only); retry did not run -> unclassified (blocks like real). */
export function classifyReds(reds: readonly TestRef[], retry: RetryOutcome, tierFor: (t: TestRef) => Tier): ClassifiedRed[] {
  return dedupeRefs(reds).map((t) => {
    const tier = tierFor(t);
    const ref = { file: t.file, title: t.title, tier };
    if (retry.kind === 'stopped') return { ...ref, cls: 'unclassified', reason: `not classified, treated as real: ${retry.reason}` };
    if (titlePassed(retry.json, t)) return { ...ref, cls: 'flaky-on-retry', reason: 'passed on the one retry (candidate known-red; log in the flake ledger)' };
    return tier === 'P2' ? { ...ref, cls: 'p2-record', reason: 'P2 red, failed on retry: recorded, never blocks (propose a known-red entry)' } : { ...ref, cls: 'real', reason: `${tier} red, failed on retry` };
  });
}
export interface RoundSig {
  /** The fix worktree HEAD the diff is relative to (a diff is only comparable with another against the same base). */
  readonly base: string;
  /** Normalised staged diff, see normalizeDiff. */
  readonly diff: string;
  readonly error: string;
}
const COMMENT_ONLY = /^(\/\/|\/\*|\*( |\/|$))/;
const HASH_COMMENT_FILE = /\.(sh|ya?ml|py)$/;
const FILE_HEADER = /^(\+\+\+|---) [ab/]/;
/** Added and removed lines only, in diff order (reordering statements is a real change), whitespace collapsed; blank and comment-only lines dropped (`#` counts as a comment only in sh, yaml and py files, never for #private fields or CSS #ids). */
export function normalizeDiff(diff: string): string {
  let hash = false;
  const out: string[] = [];
  for (const l of diff.split('\n')) {
    if (FILE_HEADER.test(l)) {
      if (l.startsWith('+++')) hash = HASH_COMMENT_FILE.test(l.slice(4).trim());
      continue;
    }
    if (!l.startsWith('+') && !l.startsWith('-')) continue;
    const body = l.slice(1).replace(/\s+/g, ' ').trim();
    if (body === '' || COMMENT_ONLY.test(body) || (hash && body.startsWith('#'))) continue;
    out.push(`${l[0] ?? ''}${body}`);
  }
  return out.join('\n');
}
/** Error signature from the re-run's Playwright JSON (extractFailures message): its first three non-empty lines (the matcher line plus Expected/Received), '' when there is no error text. Numbers in the first line and durations (`5000ms`) anywhere are masked; the compared values on later lines stay, so a different value is progress. */
export function errorSig(message: string): string {
  if (message.startsWith('(no error text')) return '';
  const lines = message.split('\n').map((l) => l.trim()).filter((l) => l !== '').slice(0, 3);
  return lines
    .map((l, i) => (i === 0 ? l.replace(/\d+(?:\.\d+)?/g, '#') : l.replace(/\d+(?:\.\d+)?\s?(?:ms|s)\b/g, '#')))
    .join(' | ')
    .slice(0, 300);
}
/** The round repeats ANY earlier round of this failure (same normalised diff on the same base, or the same error): another round cannot help (needs-human). Catches A,B,A,B. */
export const noProgress = (earlier: readonly RoundSig[], cur: RoundSig): boolean =>
  earlier.some((p) => (p.base === cur.base && p.diff === cur.diff) || (cur.error !== '' && p.error === cur.error));
export const blockingReds = (c: readonly ClassifiedRed[]): ClassifiedRed[] => c.filter((r) => r.cls === 'real' || r.cls === 'unclassified');
/** clean-push: nothing blocks (WP1 push); else fix the blocking reds, however many (no broken-night shortcut since 2026-11-26). */
export function redsVerdict(c: readonly ClassifiedRed[]): 'clean-push' | 'fix' {
  return blockingReds(c).length === 0 ? 'clean-push' : 'fix';
}
const TIER_ORDER: Record<Tier, number> = { P0: 0, P1: 1, P2: 2 };
/** P0 first, then P1, then the rest; stable within a tier. */
export const byTier = <T extends TestRef>(items: readonly T[], tierFor: (t: TestRef) => Tier): T[] =>
  items.map((t, i) => ({ t, i, k: TIER_ORDER[tierFor(t)] })).sort((a, b) => a.k - b.k || a.i - b.i).map((x) => x.t);
/** Proposed known-red.json entry text for a flaky or P2 red (the report lists it; a human or the coordinator records it). */
export const knownRedProposal = (c: ClassifiedRed, firstSeen: string): string =>
  JSON.stringify({ file: specPath(c.file), titleIncludes: c.title, tier: c.tier, firstSeen, idea: '<ideas/brainstorm/...md>', status: 'open' });


/** Any non-zero exit, signal or timeout. */
export const childFailed = (r: ChildResult): boolean => r.code !== 0 || !!r.signal || !!r.timedOut;
/** Router re-run: a signal, a timeout or an exit other than 0/1 stops the whole loop and is never retried. */
export const rerunStops = (r: ChildResult): boolean => !!r.signal || !!r.timedOut || stopsLoop(r.code);

/** Green means the title really passed: every test of the spec ended `expected` with a `passed` result (not skipped). */
export function titlePassed(json: unknown, ref: TestRef): boolean {
  let seen = false;
  let ok = true;
  const same = (a: string, b: string): boolean => a === b || a.endsWith(`/${b}`) || b.endsWith(`/${a}`);
  const walk = (n: { file?: string; specs?: { title?: string; file?: string; tests?: { status?: string; results?: { status?: string }[] }[] }[]; suites?: unknown[] }, file: string): void => {
    const f = n.file ?? file;
    for (const sp of n.specs ?? []) {
      if (sp.title !== ref.title || !same(sp.file ?? f, ref.file)) continue;
      seen = true;
      const tests = sp.tests ?? [];
      if (tests.length === 0) ok = false;
      for (const t of tests) {
        const last = (t.results ?? [])[(t.results ?? []).length - 1];
        if (t.status !== 'expected' || last?.status !== 'passed') ok = false;
      }
    }
    for (const c of n.suites ?? []) walk(c as typeof n, f);
  };
  for (const s of ((json ?? {}) as { suites?: unknown[] }).suites ?? []) walk(s as Parameters<typeof walk>[0], '');
  return seen && ok;
}
export type RetryStopCause = 'auth' | 'sha-mismatch' | 'pc-unreachable' | 'pc-busy' | 'ran-and-timed-out' | 'queued-never-started' | 'router-stopped';
type StopInput = ChildResult & { readonly stderr?: string; readonly stdout?: string };
/** Cause class of a stopped classification retry (from router exit, signal, timeout and output). */
export function retryStopCause(r: StopInput): RetryStopCause {
  const out = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
  const started = /\b(running|started|passed|failed)\b/i.test(out);
  return /\b(auth|publickey|permission denied|401|403)\b/i.test(out) ? 'auth'
    : r.code === 99 ? 'sha-mismatch'
      : r.code === 94 ? 'pc-unreachable'
        : r.code === 95 ? 'pc-busy'
          : r.timedOut || r.signal ? (started ? 'ran-and-timed-out' : 'queued-never-started')
            : 'router-stopped';
}
/** Exactly one bounded re-submit is allowed, only for a retry that never got a PC slot, and only when the full reduced timeout still ends before the deadline. */
export const shouldResubmitRetry = (r: StopInput, alreadyResubmitted: boolean, timeoutLeftMs: number, reducedMs: number): boolean =>
  !alreadyResubmitted && retryStopCause(r) === 'queued-never-started' && timeoutLeftMs >= reducedMs;
/** Why a stopped classification retry could not run: names the cause class, the router exit and a short redacted tail (no host, IP or URL). */
export function retryStopReason(r: StopInput): string {
  const out = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
  const tail = redact(out).replace(/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi, '<url>').split('\n').map((l) => l.trim()).filter(Boolean).slice(-3).join(' | ').slice(-200);
  const cause = retryStopCause(r);
  return `router exit ${String(r.code)}${r.signal ? ` (${r.signal})` : ''}${r.timedOut ? ' (timed out)' : ''}, cause ${cause}: the retry could not run${tail ? `; stderr tail: ${tail}` : ''}`;
}
/** After a re-run exit other than green (0) or red (1) the whole loop stops (89/94/95/96 and anything unknown). */
export const stopsLoop = (exit: number): boolean => STOP_EXITS.includes(exit) || (exit !== 0 && exit !== 1);

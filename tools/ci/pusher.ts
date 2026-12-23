/**
 * Single pusher (re-architecture slice 5b): `pushToMain(d, sha, why)` is the one guarded way to put a commit on origin/main.
 * Under the shared lease `push-main` (tools/ci/lease.ts, `<git common dir>/tte-locks`; ttlHard 10 min, heartbeat ttlHard/3 because
 * spawnSync cannot send heartbeats) it fetches, re-checks that origin/main is an ancestor of `sha`, verifies the lease token, and runs
 * the plain fast-forward `pushArgsFor(sha)` (never forced), releasing in `finally`. A live holder is waited for up to 12 min but never
 * past `hardStopMs`, then `lease-held`. A lease fs error (EACCES, missing dir) fails open: the push proceeds with `lease: 'bypassed'`.
 * `dispatchPages` stays with the callers. Tests: tests/repo/pusher.test.ts.
 */
import { appendFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { explainPush } from './evidence';
import { readEvidenceReclassified } from './evidence-reclassify';
import { acquireLease, heartbeat, releaseLease, verifyToken, type Lease } from './lease';
import { pushArgsFor } from './push-args';
import { redact } from './redact';
import { blockingSleep } from '../sleep';

export const PUSH_LEASE = 'push-main';
export const PUSH_LEASE_TTL_MS = 10 * 60_000;
export const PUSH_LEASE_HEARTBEAT_MS = PUSH_LEASE_TTL_MS / 3;
export const PUSH_LEASE_WAIT_MS = 12 * 60_000;
const PUSH_LEASE_POLL_MS = 5_000;

type Env = Readonly<Record<string, string | undefined>>;
export interface PusherDeps {
  env: Env;
  repo: string;
  /** `<git common dir>/tte-locks`. */
  leaseDir: string;
  run: (cmd: string, args: readonly string[], cwd: string, env: Env, timeoutMs?: number) => { code: number; stdout: string; stderr: string };
  /** Milliseconds (injected clock). */
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  /** Absolute ms time past which no lease wait continues. */
  hardStopMs: number;
  out?: (s: string) => void;
  pid?: number;
  pidAlive?: (pid: number) => boolean;
  /** Shadow mode: when set, the push prints what the evidence ledger at this path says about `sha`. It never blocks or changes the push. */
  evidencePath?: string;
  /** Opt-in (default false): with `evidencePath`, a push the ledger would refuse is not made and the outcome carries the reasons. With it on, an unknown tree, an unreadable ledger or a missing `evidencePath` also block (fail closed). No caller sets it yet. */
  bindEvidence?: boolean;
}

/** The `tte-locks` dir under the git common dir; when `rev-parse` gave nothing, under `fallbackGitDir` (callers pass `<repo>/.git`, so the pushers share one dir). */
export const pushLeaseDirFor = (commonDirOut: string, fallbackGitDir: string): string => join(commonDirOut.trim() !== '' ? commonDirOut.trim() : fallbackGitDir, 'tte-locks');

export type PushKind = 'pushed' | 'already-on-origin' | 'lease-held' | 'blocked' | 'push-failed';
export interface PushOutcome {
  kind: PushKind;
  reason: string;
  /** `held`: the lease was taken; `bypassed`: lease fs error, push went ahead without it; `none`: never reached the lease. */
  lease: 'held' | 'bypassed' | 'none';
  /** Set only when `bindEvidence` refused the push: the ledger's reasons. */
  reasons?: string[];
}

const done = (kind: PushKind, reason: string, lease: PushOutcome['lease']): PushOutcome => ({ kind, reason, lease });
type Held = { token: string; lease: Lease };

type Acquired = { held: Held | null; mode: PushOutcome['lease'] };
const noop = (): void => {};
/** One acquire attempt: null = a live holder (wait and retry); a lease fs error fails open (`held: null`, `bypassed`). */
function tryAcquire(d: PusherDeps): Acquired | null {
  const out = d.out ?? noop;
  try {
    const held = acquireLease(d.leaseDir, PUSH_LEASE, { ttlHard: PUSH_LEASE_TTL_MS, heartbeatMs: PUSH_LEASE_HEARTBEAT_MS, now: d.now, pid: d.pid, pidAlive: d.pidAlive, log: (l: string): void => out(`${l}\n`) });
    return held ? { held, mode: 'held' } : null;
  } catch (e) {
    out(`push lease unavailable (${(e as Error).message}); pushing without it\n`);
    return { held: null, mode: 'bypassed' };
  }
}

function lockedPush(d: PusherDeps, sha: string, why: string, a: Acquired): PushOutcome {
  try {
    return pushLocked(d, sha, why, a.held, a.mode);
  } finally {
    if (a.held) {
      try { releaseLease(a.held.lease); } catch { /* the lease file is gone or unwritable: nothing left to release */ }
    }
  }
}

function invalidSha(sha: string): PushOutcome | null {
  try {
    pushArgsFor(sha);
    return null;
  } catch (e) {
    return done('blocked', (e as Error).message, 'none');
  }
}
const heldOut = (d: PusherDeps, start: number): PushOutcome => done('lease-held', `another live pusher holds ${PUSH_LEASE}; gave up after ${String(d.now() - start)} ms`, 'none');

export async function pushToMain(d: PusherDeps, sha: string, why: string): Promise<PushOutcome> {
  const bad = invalidSha(sha);
  if (bad) return bad;
  const start = d.now();
  const giveUpAt = Math.min(d.hardStopMs, start + PUSH_LEASE_WAIT_MS);
  for (;;) {
    const a = tryAcquire(d);
    if (a) return lockedPush(d, sha, why, a);
    if (d.now() >= giveUpAt) return heldOut(d, start);
    await d.sleep(Math.min(PUSH_LEASE_POLL_MS, giveUpAt - d.now()));
  }
}

/** A pinned clock for rehearsals that still advances when the pusher waits: `now()` moves only through `sleepSync`, so a live lease holder is given up on at the wait cap instead of forever. */
export function steppedClock(start: Date): { now: () => Date; sleepSync: (ms: number) => void } {
  let t = start.getTime();
  return { now: () => new Date(t), sleepSync: (ms) => { t += Math.max(1, ms); } };
}

/** Blocks the thread without spinning (no event loop turn: the 02:00 chain is synchronous). */
export { blockingSleep };

/** `pushToMain` for synchronous callers: same lease, checks and outcomes; waits with `d.sleepSync` (default `blockingSleep`) instead of `d.sleep`. */
export function pushToMainSync(d: PusherDeps & { sleepSync?: (ms: number) => void }, sha: string, why: string): PushOutcome {
  const bad = invalidSha(sha);
  if (bad) return bad;
  const wait = d.sleepSync ?? blockingSleep;
  const start = d.now();
  const giveUpAt = Math.min(d.hardStopMs, start + PUSH_LEASE_WAIT_MS);
  for (;;) {
    const a = tryAcquire(d);
    if (a) return lockedPush(d, sha, why, a);
    if (d.now() >= giveUpAt) return heldOut(d, start);
    wait(Math.min(PUSH_LEASE_POLL_MS, giveUpAt - d.now()));
  }
}

export type ShadowVerdict = 'allow' | 'refuse' | 'unknown' | 'unavailable';
export interface ShadowJudgement { line: string; verdict: ShadowVerdict; reasons: string[]; tree: string }

/** The tree of `sha`, or the error `git rev-parse` threw; resolved once per push so the shadow judge and the binding see the same tree. */
export type ResolvedTree = { tree: string } | { error: Error };
export function resolveTree(d: PusherDeps, sha: string): ResolvedTree {
  try {
    return { tree: d.run('git', ['rev-parse', `${sha}^{tree}`], d.repo, d.env).stdout.trim() };
  } catch (e) {
    return { error: e as Error };
  }
}
function treeOrThrow(r: ResolvedTree): string {
  if ('error' in r) throw r.error;
  return r.tree;
}

/** Shadow verdict (never throws, never blocks): whether the ledger would have allowed this push, as a console line plus the structured verdict. */
export function shadowJudge(d: PusherDeps, sha: string, resolved?: ResolvedTree): ShadowJudgement | undefined {
  if (d.evidencePath === undefined) return undefined;
  let tree = '';
  try {
    tree = treeOrThrow(resolved ?? resolveTree(d, sha));
    if (tree === '') return { line: 'evidence (shadow): tree unknown, not judged', verdict: 'unknown', reasons: [], tree };
    const why = explainPush({ sha, tree }, readEvidenceReclassified(d.evidencePath, d.repo), true);
    if (why.length === 0) return { line: 'evidence (shadow): would allow this push', verdict: 'allow', reasons: [], tree };
    return { line: `evidence (shadow): would refuse: ${why.join('; ')}`, verdict: 'refuse', reasons: why, tree };
  } catch (e) {
    const m = (e as Error).message;
    return { line: `evidence (shadow): unavailable (${m})`, verdict: 'unavailable', reasons: [m], tree };
  }
}

/** Shadow verdict line (never throws, never blocks). */
export const shadowEvidenceLine = (d: PusherDeps, sha: string): string | undefined => shadowJudge(d, sha)?.line;

/** Durable shadow row: one JSON line in `evidence-shadow.jsonl` beside `evidencePath`. Never throws, never changes the push. */
function logShadow(d: PusherDeps, sha: string, j: ShadowJudgement): void {
  try {
    if (d.evidencePath === undefined) return;
    const row = { at: new Date(d.now()).toISOString(), sha, tree: j.tree, verdict: j.verdict, reasons: j.reasons, bound: d.bindEvidence === true };
    appendFileSync(join(dirname(d.evidencePath), 'evidence-shadow.jsonl'), `${JSON.stringify(row)}\n`);
  } catch {
    /* a log failure must not matter to the push */
  }
}

/** Reasons the ledger refuses `sha`, only when binding is on; empty otherwise (shadow, fails open). With binding on it fails closed: an unknown tree, a throwing ledger read or a missing `evidencePath` each yield a named reason. */
export function bindingReasons(d: PusherDeps, sha: string, resolved?: ResolvedTree): string[] {
  if (d.bindEvidence !== true) return [];
  if (d.evidencePath === undefined) return ['evidence binding: evidencePath missing, cannot judge'];
  try {
    const tree = treeOrThrow(resolved ?? resolveTree(d, sha));
    return tree === '' ? ['evidence binding: tree unknown, cannot judge'] : explainPush({ sha, tree }, readEvidenceReclassified(d.evidencePath, d.repo), true);
  } catch (e) {
    return [`evidence binding: ledger read failed (${(e as Error).message})`];
  }
}

function pushLocked(d: PusherDeps, sha: string, why: string, held: Held | null, mode: PushOutcome['lease']): PushOutcome {
  const git = (...a: string[]) => d.run('git', a, d.repo, d.env);
  if (git('fetch', 'origin', 'main').code !== 0) return done('blocked', 'git fetch origin main failed', mode);
  if (git('merge-base', '--is-ancestor', sha, 'origin/main').code === 0) return done('already-on-origin', `${sha.slice(0, 7)} is already contained in origin/main`, mode);
  if (git('merge-base', '--is-ancestor', 'origin/main', sha).code !== 0) return done('blocked', `origin/main is not an ancestor of ${sha.slice(0, 7)} (would not fast-forward)`, mode);
  if (held && !(verifyToken(held.lease, held.token) && heartbeat(held.lease, d.now))) return done('blocked', 'push lease was lost before the push', mode);
  const resolved = d.evidencePath === undefined ? undefined : resolveTree(d, sha);
  const shadow = shadowJudge(d, sha, resolved);
  if (shadow !== undefined) {
    (d.out ?? noop)(`${shadow.line}\n`);
    logShadow(d, sha, shadow);
  }
  const refused = bindingReasons(d, sha, resolved);
  if (refused.length > 0) return { ...done('blocked', `evidence refuses this push: ${refused.join('; ')}`, mode), reasons: refused };
  const r = d.run('git', pushArgsFor(sha), d.repo, d.env);
  if (r.code !== 0) return done('push-failed', redact(`git push failed (not forced): ${r.stderr.trim().split('\n').pop() ?? ''}`), mode);
  return done('pushed', `pushed ${sha.slice(0, 7)} to origin/main (${why})`, mode);
}

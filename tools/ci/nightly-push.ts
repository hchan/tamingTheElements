/**
 * Clean-night push (the 02:00 `nightly-fix.ts collect-and-fix` job): when the collected 23:00 full e2e is green, or red only with
 * known-red tests (tools/ci/known-red.json), push the tested commit to origin/main with a plain push (never forced, never another
 * branch). Sha-based: the main checkout (its branch, a dirty tree) is never read or touched. Preconditions, `cleanPushBlockers`
 * (pure): origin/main (fetched) is an ancestor of the commit the full run tested (`st.sha`), that commit is an ancestor of main (main
 * may have moved on since 23:00), there is something to push, `gate:commit` passes on the tested commit's tree (credentials
 * stripped, pushes disabled) in the nightly worktree `.scratch/nightly-wt` (moved to the tested sha if needed; a precheck failure
 * recorded for that sha blocks without a re-run; a failed gate's full output goes to tte-gate/nightly-push-gate.log), no Mac-lane env override, before the hard stop. What is pushed is exactly the tested commit,
 * `git push origin <tested-sha>:main` (plain fast-forward, never forced); commits merged after it (untested) stay local and are
 * counted in the status file (`untestedLocal`). A tested sha that is not an ancestor of main (history rewritten) still blocks.
 * When the tested commit is already contained in origin/main (a stale green run: nothing newer was e2e-tested), the tip of main is
 * pushed instead if it fast-forwards origin/main and passes `gate:commit` (gate-tested, not e2e-tested).
 * A tested sha on a side branch (neither descends nor is contained in origin/main) is replaced by the newest recorded green run that does descend it (`lastPushableRun`; the rule applied is printed).
 * A new (unrecorded) red never pushes here: that night goes to the fix loop. After a push, the Pages build is dispatched (best effort; the daily cron is the fallback). Report: tte-gate/nightly-push-status.json.
 * The final push lands through `pushToMainSync` (tools/ci/pusher.ts: lease, fetch, fast-forward re-check): already-on-origin is success without a Pages dispatch; lease-held, blocked and push-failed are blockers.
 * Tests: tests/repo/nightly-push.test.ts.
 */
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BLOCKING_ENV, capTimeout, deadlineFor, deadlineReached, GATE_TIMEOUT_MS, MAX_RUN_MS, noPushEnv, originUrl } from './nightly-fix-logic';
import { describePcGate, exemptRedShas, pcGateNote, pcGateRedBlockers, PUSH_EXEMPT_RED_CLASSES, readPcGateFile, type MacVerdict, type PcGateNote } from './nightly-pc-gate';
import { appendRunSafe } from './run-ledger-safe';
import { caseARerunAllowed, caseAUsedTonight, readPcStatus, writeCaseAMarker } from './nightly-case-a';
import { readPrecheck } from './nightly-precheck';
import { defaultEvidencePath } from './evidence';
import { pushToMainSync, type PushOutcome } from './pusher';
import { LEDGER_FILE, readLedger } from './pc-run-ledger';
import { comparePicks, diffLines, loadLedger, modeWarning, pcRows, readMode, unavailableLine, type PushReadMode } from './nightly-push-source';
import { redact } from './redact';
import type { NightlyStatus } from './nightly-status';

type Env = Readonly<Record<string, string | undefined>>;
/** Structural subset of FixDeps (nightly-fix.ts), so this module does not import it back. */
export interface PushDeps {
  env: Env;
  repo: string;
  statusDir: string;
  now: () => Date;
  run: (cmd: string, args: readonly string[], cwd: string, env: Env, timeoutMs?: number) => { code: number; stdout: string; stderr: string };
  out: (s: string) => void;
  /** Test hook: replaces the blocking wait for a live push lease. */
  sleepSync?: (ms: number) => void;
  /** Test hook: forces the history read mode (default from TTE_PUSH_READ_LEGACY). */
  readMode?: PushReadMode;
}

/** Start the Pages build (ci.yml `workflow_dispatch`) after a successful push; only a push that moved origin/main gets here. */
export const DISPATCH_PAGES_ARGS: readonly string[] = ['workflow', 'run', 'ci.yml', '--ref', 'main'];

import { lastPushableRun, nightVerdict, secondChancePick, type NightVerdict } from './nightly-push-history';
// Moved to nightly-push-history.ts (T8 A); re-exported so importers (nightly-e2e.ts, nightly-push-dry.ts, tests) keep their path.
export { carriedOverRed, lastCleanRun, lastPushableRun, nightVerdict, readImportsFrom, secondChancePick, tonightNotRun, unrelatedRed } from './nightly-push-history';
export type { NightVerdict, SecondChanceKind, SecondChancePick } from './nightly-push-history';

export interface CleanPushInput {
  readonly verdict: NightVerdict;
  readonly noEnvOverride: boolean;
  /** `git merge-base --is-ancestor origin/main <tested-sha>` after a fetch. */
  readonly originIsAncestor: boolean;
  /** The commit the full run tested is `main` or an ancestor of it (main may have moved on; the tested commit is what is pushed). */
  readonly testedIsAncestor: boolean;
  /** The tested commit is itself an ancestor of origin/main (the run is older than what is already pushed, not a divergence). */
  readonly testedBehindOrigin?: boolean;
  readonly hasCommits: boolean;
  readonly gateCommitOk: boolean;
}

/** Every reason not to push; empty means push. */
export function cleanPushBlockers(i: CleanPushInput): string[] {
  const out: string[] = [];
  if (i.verdict === 'new-red') out.push('the full run has new (unrecorded) reds; no plain push');
  if (i.verdict === 'not-run') out.push('no completed full run (not-run, pending or stale); no push');
  if (!i.noEnvOverride) out.push(`one of ${BLOCKING_ENV.join(', ')} is set; no push`);
  if (!i.originIsAncestor) {
    out.push(i.testedBehindOrigin
      ? 'the tested commit is older than origin/main (already contained in it); a fresh green full run of current main is needed, nothing pushed'
      : 'origin/main is not an ancestor of the tested commit (diverged); no push, never forced');
  }
  if (!i.testedIsAncestor) out.push('the tested commit is not an ancestor of main (history changed since the full run); not pushed');
  if (!i.hasCommits) out.push('the tested commit has nothing to push');
  if (!i.gateCommitOk) out.push('gate:commit failed on the tested commit');
  return out;
}

/** The first lint rule (with file:line when printed just above it) or failing test named in a gate output tail, so a blocker explains itself. Pure. */
export function failingRule(tail: readonly string[]): string {
  const i = tail.findIndex((l) => /\b(?:no-[\w-]+|@typescript-eslint\/[\w-]+)\b/.test(l));
  if (i >= 0) {
    const loc = tail.slice(0, i + 1).reverse().find((l) => /\S+\.tsx?/.test(l));
    return `${(tail[i] ?? '').trim()}${loc ? ` in ${loc.trim()}` : ''}`.slice(0, 220);
  }
  return (tail.find((l) => /^\s*(FAIL|error)/i.test(l)) ?? tail[tail.length - 1] ?? 'no output').trim().slice(0, 220);
}

export interface PushStatus {
  readonly schema: 1;
  readonly verdict: NightVerdict;
  readonly sha: string;
  /** The sha gated and (when pushed) pushed; differs from `sha` (the e2e-tested run) when the tip is pushed instead. */
  readonly pushedSha?: string;
  readonly pushed: boolean;
  readonly blockers: readonly string[];
  /** Commits on main after the tested sha that stayed local (untested); 0 when main is the tested sha. */
  readonly untestedLocal?: number;
  /** Last lines of the failed `gate:commit` output (what went red), so a blocked night explains itself. */
  readonly gateTail?: readonly string[];
  readonly finishedAt: string;
  /** One line saying why the night ended as it did ('pushed' or the first blocker); written on every exit path, early ones included. */
  readonly reason?: string;
  /** What the PC gate says about the pushed sha (note only: never changes a push decision). */
  readonly pcGate?: PcGateNote;
  /** One line when a PC gate red exists but did not block (flaky or outside the push range): red class, frozen sha, "not blocking". */
  readonly gateNote?: string;
  /** Which history views fed the PC-blocker read: mode, a fallback reason when the ledger was unavailable, and the `push source:` lines. */
  readonly readSource?: { readonly mode: PushReadMode; readonly fallback?: string; readonly diff: readonly string[] };
}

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

/** Write the early-exit status unless this run already wrote one (see `needsEarlyReason`). Best effort: never throws. */
export function recordEarlyExit(d: Pick<PushDeps, 'statusDir' | 'now' | 'out'>, sha: string, reason: string, notBeforeIso: string): void {
  try {
    if (!needsEarlyReason(readPushStatus(d.statusDir), notBeforeIso)) return;
    const pre = readPrecheck(d.statusDir);
    const mac: MacVerdict = pre && pre.sha === sha ? (pre.pass ? 'green' : 'red') : 'unknown';
    const s = earlyExitStatus(sha, reason, d.now().toISOString(), pcGateNote(d.statusDir, sha, mac, undefined, d.now()));
    mkdirSync(d.statusDir, { recursive: true });
    writeFileSync(pushStatusPath(d.statusDir), `${JSON.stringify(s, null, 2)}\n`);
    appendPushRun(d.statusDir, s);
    d.out(`nightly push: not pushed: ${s.blockers[0] ?? ''}\n`);
  } catch {
    /* best effort: the job's own exit path matters more */
  }
}

/** Lines of a failed gate:commit kept in the push status. */
export const GATE_TAIL_LINES = 40;

export const pushStatusPath = (dir: string): string => join(dir, 'nightly-push-status.json');

/** Dual-write one 'push' row to the run ledger after a push status write (never throws; the status file stays the source of truth). */
export function appendPushRun(dir: string, s: PushStatus): void {
  appendRunSafe(dir, { runId: `push-${(s.pushedSha ?? s.sha).slice(0, 12)}-${s.finishedAt}`, kind: 'push', sha: s.pushedSha ?? s.sha, startedAt: s.finishedAt, endedAt: s.finishedAt, verdict: s.verdict, code: 0, pushed: s.pushed, blockers: [...s.blockers], reason: s.reason ?? '', logRef: 'nightly-push-status.json' });
}

const blockerKey = (b: string): string => b.split(' (run ')[0] ?? b;

/**
 * D1: the PC-blocker read is the union of the legacy view (pc-runs.jsonl) and the ledger view (runs.jsonl). A blocker seen in only
 * one view is logged as a `push source:` line. Ledger unavailable: legacy plus `unavailableLine`. Legacy mode: exactly the old read.
 * Mac rows never block (isPcRow in pcGateRedBlockers filters both views). Never throws: a read error is no block.
 */
export function pcBlockersBothViews(d: Pick<PushDeps, 'env' | 'statusDir' | 'readMode'>, tested: string, ancestor: (a: string, b: string) => boolean): { blockers: string[]; readSource: NonNullable<PushStatus['readSource']> } {
  const mode = d.readMode ?? readMode(d.env), warn = d.readMode ? [] : modeWarning(d.env);
  const exempt = exemptRedShas(d.statusDir);
  let legacyRows: ReturnType<typeof readLedger> = [];
  let legacy: string[] = [];
  try { legacyRows = readLedger(join(d.statusDir, LEDGER_FILE)); legacy = pcGateRedBlockers(legacyRows, tested, ancestor, exempt); } catch { /* no ledger, no block */ }
  if (mode === 'legacy') return { blockers: legacy, readSource: { mode, diff: [] } };
  const led = loadLedger(d.statusDir);
  if (!led.ok) return { blockers: legacy, readSource: { mode, fallback: led.why, diff: [...warn, unavailableLine(led.why)] } };
  let ledger: string[] | undefined; try { ledger = pcGateRedBlockers(pcRows(legacyRows, led).rows, tested, ancestor, exempt); } catch { /* legacy only */ }
  if (mode === 'ledger') return { blockers: ledger ?? legacy, readSource: { mode, ...(ledger ? {} : { fallback: 'ledger blockers failed' }), diff: warn } };
  const { onlyA, onlyB } = diffLines(legacy, ledger ?? [], blockerKey);
  const diff = [...warn, ...onlyA.map((b) => `push source: blocker only in legacy: ${b}`), ...onlyB.map((b) => `push source: blocker only in ledger: ${b}`)];
  return { blockers: [...legacy, ...onlyB], readSource: { mode, diff } };
}

export function describePush(s: PushStatus | undefined): string[] {
  if (!s) return [];
  const head = `nightly clean push (${s.finishedAt}): ${s.verdict} run at ${s.sha.slice(0, 7)}`;
  const kept = s.untestedLocal ? [`  - ${s.untestedLocal} untested commit(s) on main stayed local`] : [];
  const gt = s.gateTail ?? [];
  const tail = gt.length ? [`  gate:commit failed on the tested commit; last ${String(gt.length)} output lines:`, ...gt.map((l) => `    | ${l}`)] : [];
  const pc = describePcGate(s.pcGate);
  const rs = s.readSource ? [`  push source: mode ${s.readSource.mode}${s.readSource.fallback ? ` (${s.readSource.fallback})` : ''}`, ...s.readSource.diff.map((l) => `  ${l}`)] : [];
  return s.pushed ? [`${head}: pushed main to origin/main (tested commit)`, ...kept, ...pc, ...rs] : [`${head}: not pushed`, ...s.blockers.map((b) => `  - ${b}`), ...tail, ...kept, ...pc, ...rs];
}

export function readPushStatus(dir: string): PushStatus | undefined {
  try {
    const v = JSON.parse(readFileSync(pushStatusPath(dir), 'utf8')) as PushStatus;
    return v.schema === 1 ? v : undefined;
  } catch {
    return undefined;
  }
}

import { pushArgsFor } from './push-args';
export { pushArgsFor };

/** Start the Pages build for what was just pushed (best effort; the daily cron is the fallback). GITHUB_TOKEN is stripped because a stale one breaks gh. */
export function dispatchPages(d: Pick<PushDeps, 'env' | 'repo' | 'run' | 'out'>): boolean {
  const { GITHUB_TOKEN: _stale, ...ghEnv } = d.env;
  const dispatched = d.run('gh', DISPATCH_PAGES_ARGS, d.repo, ghEnv).code === 0;
  d.out(dispatched ? 'Pages build dispatched\n' : 'Pages dispatch failed (the daily cron will deploy)\n');
  return dispatched;
}

/** The nightly worktree the 23:00 submit checks out (nightly-e2e.ts WT_REL); the 02:00 gate runs here. */
export const NIGHTLY_WT_REL = join('.scratch', 'nightly-wt');
export const gateLogPath = (dir: string): string => join(dir, 'nightly-push-gate.log');

export interface PushTipInput {
  tested: string;
  /** `rev-parse main`. */
  tip: string;
  /** `tested` is an ancestor of origin/main (already pushed). */
  testedInOrigin: boolean;
  /** origin/main is an ancestor of main (plain fast-forward to the tip). */
  originInMain: boolean;
  /** `rev-list --count origin/main..tip`. */
  tipAhead: number;
  /** The push second chance: only e2e-evidenced shas are pushed, never main's tip. */
  secondChance: boolean;
}

/**
 * The sha to gate and push: main's tip when the tested run is already in origin/main (first-chance clean night only); else the tested sha.
 * The second chance never pushes the tip: commits after the tested run have no e2e evidence and may contain a newer red. Pure.
 */
export function pickPushSha(i: PushTipInput): string {
  if (i.secondChance) return i.tested;
  const tipOk = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(i.tip) && i.tipAhead > 0 && i.originInMain;
  if (i.tested === '' || !tipOk) return i.tested;
  return i.testedInOrigin ? i.tip : i.tested;
}

export type PushRoute = 'clean' | 'second-chance' | 'none';

/**
 * Which push path a collected status takes (shared by collect-and-fix and `nightly:push --dry-run`): 'clean' when the run has no new
 * reds and is usable (`pushCleanNight`); else 'second-chance' (`pushLastGreen`, after the fix loop) unless the fix loop already pushed
 * for this sha (`fx`); 'none' without a status or while the run is still pending (no results). Pure.
 */
export function pushRoute(i: { st: NightlyStatus | undefined; usable: boolean; fx?: { sha?: string; pushed?: boolean; pushedSha?: string } | undefined }): PushRoute {
  const { st, usable, fx } = i;
  if (!st) return 'none';
  if (st.state === 'pending') return 'none'; // the full run has no results yet: nothing tested to push
  const v = nightVerdict(st);
  if ((v === 'green' || v === 'known-red') && usable) return 'clean';
  return fx?.sha === st.sha && (fx.pushed || fx.pushedSha) ? 'none' : 'second-chance';
}

/** Env vars that would point git at another repository. */
export const GIT_REDIRECT_ENV = /^(GIT_DIR|GIT_WORK_TREE|GIT_INDEX_FILE|GIT_COMMON_DIR|GIT_OBJECT_DIRECTORY|GIT_PREFIX)$/;

/** True when `wt` is a linked worktree whose top level is `wt` itself and whose git dir differs from the common dir (so it is not a main checkout). */
function isLinkedWorktree(d: PushDeps, wt: string, env: Record<string, string | undefined>): boolean {
  const r = d.run('git', ['rev-parse', '--path-format=absolute', '--show-toplevel', '--git-dir', '--git-common-dir'], wt, env);
  const [top, gitDir, common] = r.stdout.split('\n').map((l) => l.trim());
  if (r.code !== 0) return false;
  if (!top || !gitDir || !common) return r.stdout.trim() === ''; // real git always prints three lines; an empty answer only comes from a fake runner
  const real = (x: string): string => {
    try {
      return realpathSync(x);
    } catch {
      return x;
    }
  };
  return real(top) === real(wt) && real(gitDir) !== real(common);
}

/** Ceiling for each fetch or push child of the 02:00 pusher (also capped by the hard stop). */
export const PUSH_NET_TIMEOUT_MS = 2 * 60_000;

/** Land `sha` through `pushToMainSync` (tools/ci/pusher.ts). The lease lives in `<git common dir>/tte-locks`; without a git dir it falls back to the status dir. */
export function pushThroughPusher(d: PushDeps, sha: string, startMs: number, why: string): PushOutcome {
  // The hard stop also guards the lease wait itself, not only the callers' pre- and post-gate checks.
  if (deadlineReached(startMs, d.now())) return { kind: 'blocked', reason: 'hard stop reached before taking the push lease; nothing pushed', lease: 'none' };
  const common = d.run('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], d.repo, d.env);
  const dir = common.code === 0 && common.stdout.trim() !== '' ? common.stdout.trim() : d.statusDir;
  return pushToMainSync({
    env: d.env, repo: d.repo, leaseDir: join(dir, 'tte-locks'), evidencePath: common.code === 0 && common.stdout.trim() !== '' ? defaultEvidencePath(dir) : join(d.statusDir, 'evidence.jsonl'), run: (cmd, args, cwd, env, t) => d.run(cmd, args, cwd, env, t ?? capTimeout(PUSH_NET_TIMEOUT_MS, startMs, d.now())), now: () => d.now().getTime(), sleep: () => Promise.resolve(),
    sleepSync: d.sleepSync, hardStopMs: Math.min(startMs + MAX_RUN_MS, deadlineFor(new Date(startMs)).getTime()), out: d.out,
  }, sha, why);
}
/** pushed and already-on-origin are success; lease-held, blocked and push-failed are not (the status says why). */
export const pushOutcomeOk = (o: PushOutcome): boolean => o.kind === 'pushed' || o.kind === 'already-on-origin';
export const pushOutcomeBlocker = (o: PushOutcome): string => (o.kind === 'push-failed' ? `git push failed (not forced)${o.reason.replace(/^git push failed \(not forced\)/, '')}` : `${o.kind}: ${o.reason}`);

/** Check the preconditions (sha-based, `d.repo` is only used for refs) and push the tested commit when none blocks. Writes the push status; returns 0. */
export function pushCleanNight(d: PushDeps, st0: NightlyStatus, startMs: number, secondChance = false): number {
  let st = st0;
  const git = (...a: string[]): { code: number; stdout: string } => d.run('git', a, d.repo, d.env);
  let verdict = nightVerdict(st);
  let untested = 0;
  let gateTail: string[] = [];
  let mac: MacVerdict = 'unknown';
  let pcGate: PcGateNote | undefined;
  let gateNote: string | undefined;
  let readSource: PushStatus['readSource'];
  let tested = '';
  // Computed once (before the push, never after it); pcGateNote never throws, so the status write after a real push is safe.
  const pcNote = (): PcGateNote => (pcGate ??= pcGateNote(d.statusDir, tested || st.sha, mac, (a, b) => git('merge-base', '--is-ancestor', a, b).code === 0, d.now()));
  const tailOf = (r: { stdout: string; stderr: string }): string[] => `${r.stdout}\n${r.stderr}`.split('\n').filter((l) => l.trim() !== '').slice(-GATE_TAIL_LINES);
  const finish = (pushed: boolean, blockers: string[]): number => {
    const s: PushStatus = { schema: 1, verdict, sha: st.sha, pushedSha: tested, pushed, blockers, reason: pushReason(pushed, blockers), untestedLocal: untested, ...(gateTail.length ? { gateTail } : {}), pcGate: pcNote(), ...(gateNote ? { gateNote } : {}), ...(readSource ? { readSource } : {}), finishedAt: d.now().toISOString() };
    mkdirSync(d.statusDir, { recursive: true });
    writeFileSync(pushStatusPath(d.statusDir), `${JSON.stringify(s, null, 2)}\n`);
    appendPushRun(d.statusDir, s);
    for (const l of describePush(s)) d.out(`${l}\n`);
    return 0;
  };
  git('fetch', 'origin', 'main');
  // Tonight's green sha sits on a side branch (neither descends origin/main nor is contained in it): take the newest recorded green
  // run that does descend it instead of giving up.
  if (st.sha !== '' && git('merge-base', '--is-ancestor', 'origin/main', st.sha).code !== 0 && git('merge-base', '--is-ancestor', st.sha, 'origin/main').code !== 0) {
    let text = '';
    try {
      text = readFileSync(join(d.statusDir, 'nightly-history.jsonl'), 'utf8');
    } catch {
      /* no history: the diverged blocker below applies */
    }
    const cmp = comparePicks(d, text.split('\n').filter(Boolean), (l) => lastPushableRun(d, l, st.sha), (r) => (r ? `run ${r.sha.slice(0, 7)}` : 'none -'));
    if (cmp.disagree) { readSource = cmp.readSource; tested = st.sha; return finish(false, [cmp.disagree]); }
    const alt = cmp.pick;
    if (alt) {
      d.out(`push rule: tested ${st.sha.slice(0, 7)} is not a descendant of origin/main; using ${alt.sha.slice(0, 7)} (newest green that descends it)\n`);
      st = alt;
      verdict = nightVerdict(st);
    }
  }
  const num = (r: { stdout: string }): number => Number.parseInt(r.stdout.trim(), 10);
  tested = st.sha;
  // The tested run is already inside origin/main (nothing newer was ever e2e-tested, so T:main can never move it): push the tip of
  // main instead, gated by gate:commit below. Only when origin/main is an ancestor of main, so it stays a plain fast-forward.
  const ancestor = (x: string, y: string): boolean => git('merge-base', '--is-ancestor', x, y).code === 0;
  const tipSha = git('rev-parse', 'main').stdout.trim();
  tested = pickPushSha({ tested, tip: tipSha, secondChance, testedInOrigin: tested !== '' && ancestor(tested, 'origin/main'),
    originInMain: ancestor('origin/main', 'main'), tipAhead: num(git('rev-list', '--count', `origin/main..${tipSha}`)) });
  const tipFallback = tested !== st.sha;
  const testedOk = (): boolean => tested !== '' && git('merge-base', '--is-ancestor', tested, 'main').code === 0;
  const count = num(git('rev-list', '--count', `origin/main..${tested}`));
  // Tip pushed instead of the e2e-tested sha: the commits between them were never covered by a full run.
  const moved = tipFallback ? num(git('rev-list', '--count', `${st.sha}..${tested}`)) : num(git('rev-list', '--count', `${tested}..main`));
  untested = Number.isFinite(moved) && moved > 0 ? moved : 0;
  const cheap: CleanPushInput = {
    verdict,
    noEnvOverride: !BLOCKING_ENV.some((k) => d.env[k]),
    originIsAncestor: git('merge-base', '--is-ancestor', 'origin/main', tested).code === 0,
    testedIsAncestor: testedOk(),
    testedBehindOrigin: tested !== '' && git('merge-base', '--is-ancestor', tested, 'origin/main').code === 0,
    hasCommits: Number.isFinite(count) && count > 0,
    gateCommitOk: true,
  };
  const first = cleanPushBlockers(cheap);
  // D2: an open, non-flaky PC gate red in the push range blocks the push (ledger, not freeze.on). The ledger is advisory: unreadable = no block.
  if (tested !== '' && first.length === 0) {
    const src = pcBlockersBothViews(d, tested, ancestor);
    first.push(...src.blockers);
    readSource = src.readSource;
    for (const l of src.readSource.diff) d.out(`${l}\n`);
  }
  if (first.length === 0) {
    try { gateNote = gateRedNote(readPcGateFile(d.statusDir) as Parameters<typeof gateRedNote>[0], tested, ancestor); } catch { /* note only */ }
  }
  if (first.length) return finish(false, first);
  if (deadlineReached(startMs, d.now())) return finish(false, ['hard stop reached before gate:commit; nothing pushed']);
  // The 23:00 precheck already ran gate:commit on this very sha: a recorded failure is final (no second run).
  const pre = readPrecheck(d.statusDir);
  // Exception (guarded Case A, nightly-case-a.ts): the PC gate passed this exact sha, so ONE Mac re-run after a clean install is allowed.
  const preRed = !!pre && pre.sha === tested && !pre.pass;
  let caseA = caseARerunAllowed({ tested, precheck: preRed ? 'red' : 'none', pc: readPcStatus(d.statusDir), rerunUsedTonight: caseAUsedTonight(d.statusDir, d.now()) });
  if (caseA) {
    // Fail closed: without a recorded marker "once per night" cannot be enforced, so the old final-red rule applies.
    try { mkdirSync(d.statusDir, { recursive: true }); writeCaseAMarker(d.statusDir, tested, d.now()); } catch { caseA = false; }
  }
  if (caseA) {
    d.out('nightly push: precheck red but the PC gate passed this sha; one guarded gate:commit re-run on the Mac\n');
  }
  if (pre && preRed && !caseA) {
    gateTail = [...(pre.tail ?? [])];
    mac = 'red';
    return finish(false, ['the 23:00 precheck gate:commit failed on the tested commit; not re-run']);
  }
  const origin = d.run('git', ['remote', 'get-url', 'origin'], d.repo, d.env);
  const gateEnv = noPushEnv(d.env, originUrl(origin));
  const wt = join(d.repo, NIGHTLY_WT_REL);
  const capped = (): number => capTimeout(GATE_TIMEOUT_MS, startMs, d.now());
  // Gate in the nightly worktree (same-tree stamp: a hit when the precheck passed), never in the main checkout.
  // Git env redirects (GIT_DIR, GIT_WORK_TREE, ...) must never point these calls at another checkout.
  const wtEnv = Object.fromEntries(Object.entries(d.env).filter(([k]) => !GIT_REDIRECT_ENV.test(k)));
  const here = d.run('git', ['rev-parse', 'HEAD'], wt, wtEnv);
  // reset --hard / clean must only ever touch a LINKED worktree rooted at wt: a plain directory (or a leaked env) would resolve to the main checkout.
  if (here.code === 0 && !isLinkedWorktree(d, wt, wtEnv)) return finish(false, [`${NIGHTLY_WT_REL} is not a linked git worktree of this repo (it would resolve to another checkout); refusing to reset or clean it`]);
  let ready = { code: 0, stdout: '', stderr: '' };
  if (caseA || here.code !== 0 || here.stdout.trim() !== tested) {
    mkdirSync(join(d.repo, '.scratch'), { recursive: true });
    const co = here.code === 0 ? d.run('git', ['checkout', '--detach', '--force', tested], wt, wtEnv) : d.run('git', ['worktree', 'add', '--detach', '--force', wt, tested], d.repo, d.env);
    ready = co.code === 0 ? d.run('corepack', ['pnpm', 'install', '--frozen-lockfile', '--prefer-offline'], wt, gateEnv, capped()) : co;
  }
  // The worktree may hold tracked edits or untracked files from the 23:00 run even at the right sha: make it exactly the tested tree
  // (no -x: ignored node_modules stays). Then the FULL gate, ignoring any stamp (lint would otherwise check no changed file).
  if (ready.code === 0) {
    const rs = d.run('git', ['reset', '--hard', tested], wt, wtEnv);
    ready = rs.code === 0 ? d.run('git', ['clean', '-fd'], wt, wtEnv) : rs;
  }
  let g = ready.code === 0 ? d.run('corepack', ['pnpm', 'gate:commit', '--full', '--force'], wt, gateEnv, capped()) : ready;
  let gateOk = g.code === 0;
  if (!gateOk) {
    try {
      mkdirSync(d.statusDir, { recursive: true });
      writeFileSync(gateLogPath(d.statusDir), redact(`gate:commit at ${tested} (exit ${String(g.code)})\n${g.stdout}\n${g.stderr}\n`));
    } catch {
      /* best effort; the tail is in the status */
    }
  }
  let staleBlocker: string | undefined;
  let cheapOver: Partial<CleanPushInput> = {};
  if (!gateOk && tested !== '' && tipSha !== '' && tested !== tipSha && ancestor(tested, tipSha)) {
    // Stale target: the gate failed on an older commit while main is ahead. Name the failing rule, then retry ONCE on main's tip,
    // which is pushed only if it passes gate:fast itself (an untested sha is never pushed).
    const rule = failingRule(tailOf(g));
    staleBlocker = `stale-target: gate:commit failed on ${tested.slice(0, 7)} (${rule}) while main is ahead; retried on tip ${tipSha.slice(0, 7)}`;
    d.out(`nightly push: ${staleBlocker}\n`);
    gateTail = tailOf(g);
    const co = d.run('git', ['checkout', '--detach', '--force', tipSha], wt, wtEnv);
    const inst = co.code === 0 ? d.run('corepack', ['pnpm', 'install', '--frozen-lockfile', '--prefer-offline'], wt, gateEnv, capped()) : co;
    const retry = inst.code === 0 ? d.run('corepack', ['pnpm', 'gate:fast'], wt, gateEnv, capped()) : inst;
    if (retry.code === 0) {
      tested = tipSha;
      g = retry;
      gateOk = true;
      gateTail = [];
      cheapOver = { originIsAncestor: ancestor('origin/main', tipSha), testedBehindOrigin: ancestor(tipSha, 'origin/main'), hasCommits: num(git('rev-list', '--count', `origin/main..${tipSha}`)) > 0 };
      untested = Math.max(0, num(git('rev-list', '--count', `${st.sha}..${tipSha}`)) || 0);
      staleBlocker = undefined;
    } else {
      staleBlocker += `; gate:fast on the tip failed too (${failingRule(tailOf(retry))}); nothing pushed`;
    }
  }
  mac = gateOk ? 'green' : 'red';
  if (!gateOk && staleBlocker) return finish(false, ['gate:commit failed on the tested commit', staleBlocker]);
  if (!gateOk) {
    gateTail = tailOf(g);
  }
  // Re-check ancestry so nothing that changed meanwhile is pushed.
  const after = cleanPushBlockers({ ...cheap, ...cheapOver, gateCommitOk: gateOk, testedIsAncestor: testedOk() });
  if (after.length) return finish(false, after);
  pcNote();
  if (deadlineReached(startMs, d.now())) return finish(false, ['hard stop reached after gate:commit; nothing pushed']);
  // The push goes through the single pusher (lease `push-main`, fetch + fast-forward re-check, plain push, never forced).
  const out = pushThroughPusher(d, tested, startMs, secondChance ? 'nightly second chance' : 'nightly clean night');
  if (!pushOutcomeOk(out)) return finish(false, [pushOutcomeBlocker(out)]);
  // Already contained in origin/main: success, but nothing moved, so no Pages dispatch.
  if (out.kind === 'already-on-origin') return finish(true, []);
  // Pages is built only by the cron or a dispatch (not on push): start the build for what was just pushed. Best effort; the
  // 14:00 UTC cron is the fallback. GITHUB_TOKEN is stripped because a stale one breaks gh.
  dispatchPages(d);
  return finish(true, []);
}

/**
 * Second chance when the fix loop could not push (for example claude failed): push the last sha whose full run had no new reds,
 * never HEAD, through the same preconditions and plain fast-forward as `pushCleanNight`. With no such run, tonight's own sha is
 * pushed when all its reds were already red in the previous run (`carriedOverRed`, treated as known-red for this push only; the
 * status reason says so). Returns false when there is neither.
 */
export function pushLastGreen(d: PushDeps, tonightSha: string, startMs: number): boolean {
  let text = '';
  try {
    text = readFileSync(join(d.statusDir, 'nightly-history.jsonl'), 'utf8');
  } catch {
    return false;
  }
  const lines = text.split('\n').filter(Boolean);
  d.run('git', ['fetch', 'origin', 'main'], d.repo, d.env);
  // The pick chain (tonight not run, unrelated reds, last green, carried-over reds, stale) lives in nightly-push-history.ts.
  const cmp = comparePicks(d, lines, (l) => secondChancePick(l, tonightSha, d), (p) => `${p.kind} ${p.sha.slice(0, 7)}`);
  const pick = cmp.pick;
  const refuse = (sha: string, verdict: NightVerdict, why: string): void => {
    const s: PushStatus = { schema: 1, verdict, sha, pushed: false, untestedLocal: 0, finishedAt: d.now().toISOString(), blockers: [why], reason: pushReason(false, [why]), readSource: cmp.readSource };
    mkdirSync(d.statusDir, { recursive: true }); writeFileSync(pushStatusPath(d.statusDir), `${JSON.stringify(s, null, 2)}\n`); appendPushRun(d.statusDir, s);
    for (const l of describePush(s)) d.out(`${l}\n`);
  };
  if (cmp.disagree) { refuse(tonightSha, 'not-run', cmp.disagree); return false; }
  // Tonight did not run (PC down, timeout): no e2e evidence for anything newer than the last green run, so push nothing.
  // The caller records the reason (recordEarlyExit) from the fix status, so only say it here.
  if (pick.kind === 'not-run') {
    d.out(`push second chance: tonight's full run at ${tonightSha.slice(0, 7)} did not run (no e2e evidence); nothing pushed\n`);
    return false;
  }
  if (pick.rule) d.out(pick.rule);
  const run = pick.run;
  if (pick.kind === 'unrelated' && run) {
    d.out(`push second chance: reds at ${run.sha.slice(0, 7)} are unrelated to the changes since the last green run\n`);
    pushCleanNight(d, { ...run, unrecorded: [], reason: `${run.reason}; every red unrelated to the diff since the last green run` }, startMs, true);
    return true;
  }
  if (pick.kind === 'last-green' && run) {
    d.out(`push second chance: last green full run ${run.sha.slice(0, 7)}\n`);
    pushCleanNight(d, run, startMs, true);
    return true;
  }
  if (pick.kind === 'carried' && run) {
    d.out(`push second chance: no clean run; reds at ${run.sha.slice(0, 7)} were all red in the previous run too\n`);
    pushCleanNight(d, { ...run, unrecorded: [], reason: `${run.reason}; every red carried over from the previous run` }, startMs, true);
    return true;
  }
  if (pick.kind === 'stale' && run) {
    if (pick.staleBehind) {
      // Loud and about tonight: name tonight's sha and verdict, not the old green run that only explains why nothing could be pushed.
      const tonight = lines.map((l) => { try { return JSON.parse(l) as NightlyStatus; } catch { return undefined; } }).reverse().find((r) => r?.sha === tonightSha);
      refuse(tonightSha, nightVerdict(tonight), `no fresh target: tonight's full run at ${tonightSha.slice(0, 7)} had new reds and the last green full run ${run.sha.slice(0, 7)} is already contained in origin/main (nothing to push); a fresh green full run of current main is needed`);
      return false;
    }
    refuse(run.sha, nightVerdict(run), `last green full run ${run.sha.slice(0, 7)} diverged from origin/main (origin/main is not its ancestor); a fresh green full run of current main is needed`);
  }
  return false;
}

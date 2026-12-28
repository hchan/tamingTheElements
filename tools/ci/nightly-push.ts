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
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { loadavg } from 'node:os';
import { join } from 'node:path';
import { gateWithLoadRetry } from './nightly-gate-load';
import { ALLOW_STALE_ENV } from './gate-stale-base';
import { BLOCKING_ENV, capTimeout, deadlineFor, deadlineReached, GATE_TIMEOUT_MS, MAX_RUN_MS, noPushEnv, originUrl } from './nightly-fix-logic';
import { exemptRedShas, pcGateNote, pcGateRedBlockers, readPcGateFile, type MacVerdict, type PcGateNote } from './nightly-pc-gate';
import { caseARerunAllowed, caseAUsedTonight, readPcStatus, writeCaseAMarker } from './nightly-case-a';
import { readPrecheckChecked } from './nightly-precheck';
import { defaultEvidencePath } from './evidence';
import { pushToMainSync, type PushOutcome } from './pusher';
import { LEDGER_FILE, readLedger } from './pc-run-ledger';
import { comparePicks, diffLines, loadLedger, modeWarning, pcRows, readMode, unavailableLine, type PushReadMode } from './nightly-push-source';
import { redact } from './redact';
import { pickGateGreen } from './nightly-gate-green-pick';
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
  /** Test hook: Mac load1 reader for the load-induced-timeout retry (default os.loadavg). */
  load1?: () => number;
}

/** Start the Pages build (ci.yml `workflow_dispatch`) after a successful push; only a push that moved origin/main gets here. */
export const DISPATCH_PAGES_ARGS: readonly string[] = ['workflow', 'run', 'ci.yml', '--ref', 'main'];

import { containsNewRed, lastPushableRun, nightVerdict, secondChancePick, STALE_TARGET_MAX_AGE_MS, tonightNotRun, type NightVerdict } from './nightly-push-history';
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
/** Write the early-exit status unless this run already wrote one (see `needsEarlyReason`). Best effort: never throws. */
export function recordEarlyExit(d: Pick<PushDeps, 'statusDir' | 'now' | 'out'>, sha: string, reason: string, notBeforeIso: string): void {
  try {
    if (!needsEarlyReason(readPushStatus(d.statusDir), notBeforeIso)) return;
    const checked = readPrecheckChecked(d.statusDir);
    const pre = checked && 'kind' in checked ? undefined : checked;
    const mac: MacVerdict = pre && pre.sha === sha ? (pre.pass ? 'green' : 'red') : 'unknown';
    const why = checked && 'kind' in checked ? `${reason}; precheck file unusable: ${checked.why}` : reason;
    const s = earlyExitStatus(sha, why, d.now().toISOString(), pcGateNote(d.statusDir, sha, mac, undefined, d.now()));
    mkdirSync(d.statusDir, { recursive: true });
    writeFileSync(pushStatusPath(d.statusDir), `${JSON.stringify(s, null, 2)}\n`);
    appendPushRun(d.statusDir, s);
    d.out(`nightly push: not pushed: ${s.blockers[0] ?? ''}\n`);
  } catch {
    /* best effort: the job's own exit path matters more */
  }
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

import type { PushRunOpts, PushSlot } from './nightly-push-status';
import { gateFails } from './nightly-gate-fails';
import { describePush, earlyExitStatus, gateRedNote, GATE_TAIL_LINES, needsEarlyReason, pendingBlocker, pushReason, pushStatusPath, readPushStatus, appendPushRun, type PushStatus } from './nightly-push-status';
// Moved to nightly-push-status.ts; re-exported so importers keep their path.
export { describePush, earlyExitStatus, gateRedNote, GATE_TAIL_LINES, needsEarlyReason, pendingBlocker, pushReason, pushStatusPath, readPushStatus, appendPushRun };
export type { PushStatus, PushRunOpts, PushSlot };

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
/** Lines of the run history (nightly-history.jsonl), newest last; empty when unreadable. */
const historyLines = (dir: string): string[] => { try { return readFileSync(join(dir, 'nightly-history.jsonl'), 'utf8').split('\n').filter(Boolean); } catch { return []; } };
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
const PUSH_NET_TIMEOUT_MS = 2 * 60_000;

/** Land `sha` through `pushToMainSync` (tools/ci/pusher.ts). The lease lives in `<git common dir>/tte-locks`; without a git dir it falls back to the status dir. */
export function pushThroughPusher(d: PushDeps, sha: string, startMs: number, why: string): PushOutcome {
  // The hard stop also guards the lease wait itself, not only the callers' pre- and post-gate checks.
  if (deadlineReached(startMs, d.now())) return { kind: 'blocked', reason: 'hard stop reached before taking the push lease; nothing pushed', lease: 'none' };
  const common = d.run('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], d.repo, d.env);
  const dir = common.code === 0 && common.stdout.trim() !== '' ? common.stdout.trim() : d.statusDir;
  return pushToMainSync({
    env: d.env, repo: d.repo, leaseDir: join(dir, 'tte-locks'), evidencePath: common.code === 0 && common.stdout.trim() !== '' ? defaultEvidencePath(dir) : join(d.statusDir, 'evidence.jsonl'), run: (cmd, args, cwd, env, t) => d.run(cmd, args, cwd, env, t ?? capTimeout(PUSH_NET_TIMEOUT_MS, startMs, d.now())), now: () => d.now().getTime(), sleep: () => Promise.resolve(),
    sleepSync: d.sleepSync, hardStopMs: Math.min(startMs + MAX_RUN_MS, deadlineFor(new Date(startMs)).getTime()), out: d.out,
    bindEvidence: d.env.TTE_BIND_EVIDENCE === '1',
  }, sha, why);
}
/** pushed and already-on-origin are success; lease-held, blocked and push-failed are not (the status says why). */
export const pushOutcomeOk = (o: PushOutcome): boolean => o.kind === 'pushed' || o.kind === 'already-on-origin';
export const pushOutcomeBlocker = (o: PushOutcome): string => (o.kind === 'push-failed' ? `git push failed (not forced)${o.reason.replace(/^git push failed \(not forced\)/, '')}` : `${o.kind}: ${o.reason}`);

/** Check the preconditions (sha-based, `d.repo` is only used for refs) and push the tested commit when none blocks. Writes the push status; returns 0. */
export function pushCleanNight(d: PushDeps, st0: NightlyStatus, startMs: number, secondChance = false, reasonNote = '', opts: PushRunOpts = {}): number {
  const wtRel = opts.wtRel ?? NIGHTLY_WT_REL;
  let st = st0;
  const git = (...a: string[]): { code: number; stdout: string } => d.run('git', a, d.repo, d.env);
  let verdict = nightVerdict(st);
  let untested = 0;
  let gateTail: string[] = []; let gateFailNames: string[] = [];
  let mac: MacVerdict = 'unknown';
  let pcGate: PcGateNote | undefined;
  let gateNote: string | undefined;
  let readSource: PushStatus['readSource'];
  let tested = '';
  // Computed once (before the push, never after it); pcGateNote never throws, so the status write after a real push is safe.
  const pcNote = (): PcGateNote => (pcGate ??= pcGateNote(d.statusDir, tested || st.sha, mac, (a, b) => git('merge-base', '--is-ancestor', a, b).code === 0, d.now()));
  const tailOf = (r: { stdout: string; stderr: string }): string[] => `${r.stdout}\n${r.stderr}`.split('\n').filter((l) => l.trim() !== '').slice(-GATE_TAIL_LINES);
  const finish = (pushed: boolean, blockers: string[]): number => {
    const s: PushStatus = { schema: 1, verdict, sha: st.sha, pushedSha: tested, pushed, blockers, reason: pushed && reasonNote ? `pushed; ${reasonNote}` : pushReason(pushed, blockers), untestedLocal: untested, ...(gateTail.length ? { gateTail } : {}), ...(gateFailNames.length ? { gateFails: gateFailNames } : {}), pcGate: pcNote(), ...(gateNote ? { gateNote } : {}), ...(readSource ? { readSource } : {}), ...(opts.slot ? { slot: opts.slot } : {}), finishedAt: d.now().toISOString() };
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
  const checked = readPrecheckChecked(d.statusDir);
  // A present-but-unusable precheck file is UNKNOWN, never "no precheck": fail closed and name it.
  if (checked && 'kind' in checked) return finish(false, [`precheck file unusable: ${checked.why} (${checked.file})`]);
  const pre = checked;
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
    gateTail = [...(pre.tail ?? [])]; gateFailNames = gateFails(gateTail.join('\n'));
    mac = 'red';
    return finish(false, ['the 23:00 precheck gate:commit failed on the tested commit; not re-run']);
  }
  const origin = d.run('git', ['remote', 'get-url', 'origin'], d.repo, d.env);
  const gateEnv = noPushEnv(d.env, originUrl(origin));
  const wt = join(d.repo, wtRel);
  const capped = (): number => capTimeout(GATE_TIMEOUT_MS, startMs, d.now());
  // Gate in the nightly worktree (same-tree stamp: a hit when the precheck passed), never in the main checkout.
  // Git env redirects (GIT_DIR, GIT_WORK_TREE, ...) must never point these calls at another checkout.
  const wtEnv = Object.fromEntries(Object.entries(d.env).filter(([k]) => !GIT_REDIRECT_ENV.test(k)));
  const here = d.run('git', ['rev-parse', 'HEAD'], wt, wtEnv);
  // reset --hard / clean must only ever touch a LINKED worktree rooted at wt: a plain directory (or a leaked env) would resolve to the main checkout.
  if (here.code === 0 && !isLinkedWorktree(d, wt, wtEnv)) return finish(false, [`${wtRel} is not a linked git worktree of this repo (it would resolve to another checkout); refusing to reset or clean it`]);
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
  // The tested sha is deliberately an older green full-run sha, so gate.ts's stale-base guard (limit 20 behind main) must not refuse it (2026-12-09: exit 9, push blocked). Only this call; every other gate run keeps the guard.
  // The hook tests read slo-status.json from TTE_SLO_DIR; the live shared one is stale at push time (2026-12-09: ~13 stop-agent-pool-hook failures), so the gate child gets a fresh empty dir (removed after).
  let sloDir = '';
  if (ready.code === 0) {
    mkdirSync(join(d.repo, '.scratch'), { recursive: true });
    sloDir = mkdtempSync(join(d.repo, '.scratch', 'push-gate-slo-'));
  }
  let g = ready;
  const load1 = d.load1 ?? ((): number => loadavg()[0] ?? 0);
  let loadNote: string | undefined;
  try {
    const runGate = (): typeof g => d.run('corepack', ['pnpm', 'gate:commit', '--full', '--force'], wt, { ...gateEnv, [ALLOW_STALE_ENV]: '1', TTE_SLO_DIR: sloDir }, capped());
    const runFiles = (files: string[]): typeof g => d.run('corepack', ['pnpm', 'exec', 'vitest', 'run', ...files], wt, gateEnv, capped());
    if (ready.code === 0) ({ g, loadNote } = gateWithLoadRetry(runGate, load1, () => deadlineReached(startMs, d.now()), d.out, runFiles));
  } finally {
    if (sloDir) rmSync(sloDir, { recursive: true, force: true });
  }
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
    // Stale target: the gate failed on an older commit while main is ahead. Name the failing rule, then switch to the newest sha the PC
    // gate passed with gate:commit (no laptop gate: gate:fast refuses under no-laptop-gates). Nothing untested is ever pushed.
    const rule = failingRule(tailOf(g));
    const pick = pickGateGreen({ tested, pcGreen: readPcStatus(d.statusDir).lastGreenSha, anc: ancestor, newRed: (g) => containsNewRed(historyLines(d.statusDir), g, ancestor) });
    staleBlocker = `stale-target: gate:commit failed on ${tested.slice(0, 7)} (${rule}) while main is ahead`;
    gateTail = tailOf(g); gateFailNames = gateFails(`${g.stdout}\n${g.stderr}`);
    if (pick) {
      d.out(`nightly push: ${staleBlocker}; using ${pick.rule}\n`);
      tested = pick.sha;
      gateOk = true;
      gateTail = []; gateFailNames = [];
      cheapOver = { originIsAncestor: ancestor('origin/main', tested), testedBehindOrigin: ancestor(tested, 'origin/main'), hasCommits: num(git('rev-list', '--count', `origin/main..${tested}`)) > 0 };
      untested = Math.max(0, num(git('rev-list', '--count', `${st.sha}..${tested}`)) || 0);
      staleBlocker = undefined;
    } else {
      staleBlocker += '; no newer PC gate:commit green on main to push instead (PC verdict only, no laptop gate); nothing pushed';
      d.out(`nightly push: ${staleBlocker}\n`);
    }
  }
  mac = gateOk ? 'green' : 'red';
  if (!gateOk && staleBlocker) return finish(false, ['gate:commit failed on the tested commit', staleBlocker, ...(loadNote ? [loadNote] : [])]);
  if (!gateOk) {
    gateTail = tailOf(g); gateFailNames = gateFails(`${g.stdout}\n${g.stderr}`);
  }
  // Re-check ancestry so nothing that changed meanwhile is pushed.
  const after = cleanPushBlockers({ ...cheap, ...cheapOver, gateCommitOk: gateOk, testedIsAncestor: testedOk() });
  if (after.length) return finish(false, loadNote && !gateOk ? [...after, loadNote] : after);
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
export function pushLastGreen(d: PushDeps, tonightSha: string, startMs: number, opts: PushRunOpts = {}): boolean {
  let text = '';
  try {
    text = readFileSync(join(d.statusDir, 'nightly-history.jsonl'), 'utf8');
  } catch {
    return false;
  }
  const lines = text.split('\n').filter(Boolean);
  d.run('git', ['fetch', 'origin', 'main'], d.repo, d.env);
  // The pick chain (tonight not run, unrelated reds, last green, carried-over reds, stale) lives in nightly-push-history.ts.
  const cmp = comparePicks(d, lines, (l) => secondChancePick(l, tonightSha, d, { now: d.now(), pcGreen: readPcStatus(d.statusDir).lastGreenSha }), (p) => `${p.kind} ${p.sha.slice(0, 7)}`);
  const pick = cmp.pick;
  const refuse = (sha: string, verdict: NightVerdict, why: string): void => {
    const s: PushStatus = { schema: 1, verdict, sha, pushed: false, untestedLocal: 0, finishedAt: d.now().toISOString(), blockers: [why], reason: pushReason(false, [why]), readSource: cmp.readSource, ...(opts.slot ? { slot: opts.slot } : {}) };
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
    pushCleanNight(d, { ...run, unrecorded: [], reason: `${run.reason}; every red unrelated to the diff since the last green run` }, startMs, true, '', opts);
    return true;
  }
  if (pick.kind === 'last-green' && run) {
    const notRun = tonightNotRun(lines, tonightSha);
    d.out(`push second chance: ${notRun ? `tonight's full run at ${tonightSha.slice(0, 7)} did not run; ` : ''}last green full run ${run.sha.slice(0, 7)}\n`);
    pushCleanNight(d, run, startMs, true, notRun ? `tonight's full run at ${tonightSha.slice(0, 7)} did not run; pushed last green ${run.sha.slice(0, 7)}` : '', opts);
    return true;
  }
  if (pick.kind === 'carried' && run) {
    d.out(`push second chance: no clean run; reds at ${run.sha.slice(0, 7)} were all red in the previous run too\n`);
    pushCleanNight(d, { ...run, unrecorded: [], reason: `${run.reason}; every red carried over from the previous run` }, startMs, true, '', opts);
    return true;
  }
  if (pick.kind === 'stale' && run) {
    if (pick.staleBehind) {
      // Loud and about tonight: name tonight's sha and verdict, not the old green run that only explains why nothing could be pushed.
      const tonight = lines.map((l) => { try { return JSON.parse(l) as NightlyStatus; } catch { return undefined; } }).reverse().find((r) => r?.sha === tonightSha);
      const tv = nightVerdict(tonight);
      // Say what tonight's run really was: a green or known-red-only run reaches here when it finished before this job started (not collected by this job, so the clean route refused it).
      const what = tv === 'new-red' ? 'had new reds' : tv === 'not-run' ? 'has no results' : `was ${tv} (no new reds) but finished before this job started, so the clean route did not take it`;
      refuse(tonightSha, tv, `no fresh target: tonight's full run at ${tonightSha.slice(0, 7)} ${what} and the last green full run ${run.sha.slice(0, 7)} is already contained in origin/main (nothing to push); a fresh green full run of current main is needed`);
      return false;
    }
    if (pick.staleTarget) {
      refuse(tonightSha, nightVerdict(run), `stale target: last green full run ${run.sha.slice(0, 7)} is older than ${String(STALE_TARGET_MAX_AGE_MS / 3_600_000)} h and no fresher PC-green sha descends origin/main; its gate:commit would fail on reds main already fixed; fix on main, a fresh green full run is needed`);
      return false;
    }
    refuse(run.sha, nightVerdict(run), `last green full run ${run.sha.slice(0, 7)} diverged from origin/main (origin/main is not its ancestor); a fresh green full run of current main is needed`);
  }
  return false;
}

/**
 * Nightly full e2e on the GPU PC, in two phases so a sleeping Mac cannot lose a run:
 *   submit   fetch origin (so the bundle base is current), check out the tip of LOCAL main (pushed or not: the router bundles unpushed commits), in a detached worktree (.scratch/nightly-wt) and queue the full suite on the PC via the
 *            router (`--pc-detach`); records `pending` with the raw job id.
 *   collect  follow the pending job (`--pc-attach`), read its results.json and record pass | red | not-run. Exit 5 (COLLECT_CORRUPT_STATUS): the status file exists but is unparseable; left untouched.
 *   status   print the recorded status (exit 0 always: stale or not-run only warns).
 * Status: `<git common dir>/tte-gate/nightly-status.json` (+ nightly-history.jsonl). The PC is never bypassed: no Mac fallback.
 * After queuing, submit also runs `gate:commit` on that tip (nightly-precheck.ts; result in tte-gate/nightly-precheck.json, shown by status; never affects the exit code).
 * Submit also starts the detached result watcher (nightly-watch.ts: collect when the PC job ends; 15 min launchd backstop).
 * launchd runs submit at 23:00 and collect at 02:00 (tools/ci/nightly-install.ts). Pure logic: nightly-status.ts.
 */
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, rmSync, statfsSync, writeFileSync } from 'node:fs';
import { freemem } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { diedBeforeReport } from './e2e-failure-detail';
import { addNotice } from './red-notices';
import { fromNightly, fromNightlySkip } from './pc-run';
import { chooseTarget, TARGET_ENV } from './nightly-target';
import { LEDGER_FILE, readLedger, upsert } from './pc-run-ledger';
import { newestGreen } from './pc-greens';
import { gitIsAfter, loadKnownRed, proposeClose } from './known-red';
import { osLocalMinutes } from './os-local-clock';
import { osOffsetMin } from './pc-gate-logic';
import { redact } from './redact';
import { importantFiles, loadInputs, restFiles } from './e2e-nightly-set';
import { fileAlarmWriter, lostAlarm, notRunAlarm, type AlarmWriter } from './nightly-alarm';
import { e2eEnd, e2eNotRun, e2eStart, precheckRow } from './nightly-e2e-ledger';
import { lastCleanRun, readPushStatus } from './nightly-push';
import { dropSupersededRedBlockers } from './nightly-pc-gate';
import { loadLedger, pcRows } from './nightly-push-source';
import { exitToResult } from './exit-result';
import type { Verdict } from './result';
import { describePrecheck, makePrecheck, recordEvidence, PRECHECK_TIMEOUT_MS, precheckReason, readPrecheckChecked, writePrecheck } from './nightly-precheck';
import { decidePrecheckRetry, readRetryState, readRetryStateChecked, writeRetryState } from './nightly-precheck-retry';
import { bumpResubmitCount, decideResubmit, isJobLost, isSubmitFailed, pcProbeUp, readResubmitCount } from './nightly-resubmit';
import { noPushEnv, originUrl } from './nightly-fix-logic';
import { morningReport, type FixStatus } from './nightly-fix-logic';
import { REST_SUBDIR, decideRestRetry, restAlarmLine, restDeps } from './nightly-rest';
import { appendHistory, countPreviewExited, describeStatus, finishStatus, makeTouchedSince, makeFixedBy, notRunStatus, SHA_RE,parseRawId, parseResults, pendingStatus, prevTotalFromHistory, reconcileStatus, tierOf, NIGHTLY_TIERS, type NightlyTier, tailLines, staleRedNote, precheckRerunLine, precheckTestFiles, validateStatus, verdictLine, type NightlyStatus, type DoneIdea } from './nightly-status';

type Env = Readonly<Record<string, string | undefined>>;
export interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}
export interface Deps {
  env: Env;
  /** The checkout that holds this script (cwd for git, where the worktree is made). */
  repo: string;
  /** Directory holding nightly-status.json (the shared tte-gate dir). */
  statusDir: string;
  now: () => Date;
  run: (cmd: string, args: readonly string[], cwd: string, env: Env, timeoutMs?: number) => RunResult;
  out: (s: string) => void;
  err: (s: string) => void;
  /** Start a long-lived child that outlives this process (the result watcher). Optional so older fakes keep working. */
  spawnDetached?: (cmd: string, args: readonly string[], cwd: string, env: Env) => void;
  /** Writes an immediate RED line for the coordinator Monitor (nightly-alarm.ts). Optional: fakes write nothing. */
  alarm?: AlarmWriter;
  /** OS-minus-Node local clock shift in minutes (`osOffsetMin`); the retry quiet hours read local hours. Absent in fakes: 0. */
  localOffsetMin?: () => number;
  /** PC probe override (nightly-resubmit.ts `pcProbeUp`); absent: `pnpm pc:probe` through `run`. */
  pcProbeUp?: () => boolean;
}

export const WT_REL = join('.scratch', 'nightly-wt');
const BLOCKING_ENV = ['CI', 'TTE_E2E_LOCAL', 'TTE_ALLOW_MAC_E2E'];

export const statusPath = (dir: string): string => join(dir, 'nightly-status.json');
export const historyPath = (dir: string): string => join(dir, 'nightly-history.jsonl');

export function readStatus(dir: string): NightlyStatus | undefined {
  try {
    const st = validateStatus(JSON.parse(readFileSync(statusPath(dir), 'utf8')) as unknown);
    if (!st) return undefined;
    let results;
    try {
      results = parseResults(JSON.parse(readFileSync(join(dir, 'nightly-results.json'), 'utf8')) as unknown);
    } catch {
      results = undefined;
    }
    return reconcileStatus(st, results);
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

function writeStatus(dir: string, s: NightlyStatus): void {
  mkdirSync(dir, { recursive: true });
  writeFileSync(statusPath(dir), redact(`${JSON.stringify(s, null, 2)}\n`));
  const hp = historyPath(dir);
  const old = existsSync(hp) ? readFileSync(hp, 'utf8').split('\n').filter(Boolean) : [];
  writeFileSync(hp, `${appendHistory(old, s).join('\n')}\n`);
}

const router = (repo: string): string => join(repo, 'tools/ci/e2e-route.ts');
const routerCmd = (d: Deps, wt: string, args: string[], env: Record<string, string>): RunResult =>
  d.run('corepack', ['pnpm', 'exec', 'tsx', router(d.repo), 'run', ...args], wt, { ...d.env, TTE_E2E_VIA_QUEUE: '1', ...env });

function ranOnLine(text: string): string {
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

export function submit(d0: Deps, tier: NightlyTier = 'full'): number {
  const d = tier === 'rest' ? restDeps(d0) : d0; // a rest run never touches the nightly status or starts its watcher
  for (const k of BLOCKING_ENV) {
    if (d.env[k]) {
      d.err(`nightly: refusing to run with ${k} set (the nightly is PC only)\n`);
      return 2;
    }
  }
  const started = d.now().toISOString();
  const git = (...a: string[]): RunResult => d.run('git', a, d.repo, d.env);
  const fail = (sha: string, exit: number | null, reason: string): number => {
    const ended = d.now().toISOString();
    writeStatus(d.statusDir, notRunStatus(sha, started, ended, exit, reason, '', tier === 'full' ? undefined : tier));
    e2eNotRun(d.statusDir, sha, started, ended, exit, reason);
    d.err(`nightly: not-run (${reason})\n`);
    return 0;
  };
  const f = git('fetch', 'origin', 'main');
  if (f.code !== 0) return fail('', f.code, 'git fetch failed');
  const tipRes = git('rev-parse', 'main');
  const tip = tipRes.stdout.trim();
  if (tipRes.code !== 0 || !SHA_RE.test(tip)) return fail('', tipRes.code, 'git rev-parse main failed');
  const target = chooseTarget(targetInput(d, tip, tier));
  let sha = target.sha;
  if (target.skip) {
    const prev = readStatus(d.statusDir);
    d.out(`nightly: skip, ${sha.slice(0, 7)} already tested ${prev?.finishedAt.slice(0, 10) ?? '?'} (${prev?.state ?? '?'})\n`);
    if (prev) try { upsert(join(d.statusDir, LEDGER_FILE), fromNightlySkip(prev, started)); } catch { /* the ledger is advisory */ }
    return 0;
  }
  d.out(`nightly: target ${sha.slice(0, 7)} (${target.source}: ${target.reason})\n`);
  const wt = resolve(d.repo, WT_REL);
  const prep = existsSync(wt)
    ? d.run('git', ['checkout', '--detach', '--force', sha], wt, d.env)
    : git('worktree', 'add', '--detach', wt, sha);
  if (prep.code !== 0) return fail(sha, prep.code, 'could not prepare the nightly worktree');
  // The PC gate already ran gate:commit on a last-green target: the Mac precheck is redundant for it.
  if (target.precheck && precheck(d, wt, sha) === 'fail') {
    // A red gate on a sha main has since left (a fix merged during the 10+ min gate) is stale: retest the new tip once.
    const now = git('rev-parse', 'main').stdout.trim();
    const moved = now !== '' && now !== sha && d.run('git', ['checkout', '--detach', '--force', now], wt, d.env).code === 0;
    if (moved) sha = now;
    if (!moved || precheck(d, wt, sha) === 'fail') {
      const saved = readPrecheckChecked(d.statusDir);
      const base = precheckReason(sha, saved && !('kind' in saved) && saved.sha === sha ? (saved.failing ?? []) : []);
      const reason = saved && 'kind' in saved ? `${base} (precheck result unreadable: ${saved.file}: ${saved.why})` : base;
      d.alarm?.(notRunAlarm(d.now(), reason));
      return fail(sha, null, reason);
    }
  }
  // A tier hands the router explicit spec files: --full keeps the full lane (hardSec 7 h), the files narrow the Playwright run.
  const r = routerCmd(d, wt, ['--full', '--pc-detach', ...(tierSpecs(tier) ?? [])], {});
  const rawId = parseRawId(`${r.stdout}\n${r.stderr}`);
  if (r.code !== 0 || !rawId) {
    // Keep the router's last lines (redacted: no host, IP, user or key) so the not-run record says why, not only that it failed.
    const tail = routerTail(`${r.stdout}\n${r.stderr}`);
    const why = `${rawId ? 'submit failed' : 'no job id from the router'} (exit ${String(r.code)})`;
    if (tail.length > 0) d.err(`nightly: router output (last ${SUBMIT_TAIL_LINES} lines):\n${tail.map((l) => `  ${l}\n`).join('')}`);
    return fail(sha, r.code === 0 ? null : r.code, tail.length > 0 ? `${why}; router tail: ${tail.join(' | ')}` : why);
  }
  writeStatus(d.statusDir, pendingStatus(sha, rawId, started, undefined, tier === 'full' ? undefined : tier));
  e2eStart(d.statusDir, sha, rawId, started);
  d.out(`nightly: submitted ${rawId} for ${sha.slice(0, 7)}${tier === 'full' ? '' : ` (tier ${tier})`}\n`);
  startWatcher(d);
  return 0;
}

/**
 * `submit-retry` (launchd 00:15 and 01:15): when the 23:00 precheck failed, run the normal submit again if local main moved since the failed sha
 * (cap and 02:00 stop in nightly-precheck-retry.ts). One log line per decision. Never throws.
 */
export function submitRetry(d: Deps, tier?: NightlyTier): number {
  if (tier === 'rest') return submitRetryOn(restDeps(d), tier);
  return submitRetryOn(d, tier);
}

function submitRetryOn(d: Deps, tier?: NightlyTier): number {
  const prev = readStatus(d.statusDir);
  // A lost PC job (exit 93) is resubmitted once when the PC is back (nightly-resubmit.ts); probe only for a lost job.
  if (isJobLost(prev) || isSubmitFailed(prev)) {
    const rs = decideResubmit({ status: prev, probeUp: pcProbeUp(d), priorResubmits: readResubmitCount(d.statusDir, prev), now: d.now(), localOffsetMin: d.localOffsetMin?.() ?? 0 });
    d.out(`nightly: ${rs.reason}\n`);
    if (rs.resubmit && prev) { bumpResubmitCount(d.statusDir, prev); return submit(d, tierOf(prev)); }
    return 0;
  }
  if (tier === 'rest') {
    const dec = decideRestRetry({ status: prev, now: d.now(), localOffsetMin: d.localOffsetMin?.() ?? 0 });
    d.out(`nightly: ${dec.line}\n`);
    return dec.action === 'retry' ? submit(d, 'rest') : 0;
  }
  const read = readRetryStateChecked(d.statusDir);
  // An unreadable file counts as one retry used (fewer retries is the safe direction), never a silent reset of the cap.
  const st = read.corrupt && prev ? { failedSha: prev.sha, count: 1, lastStartMs: undefined as number | undefined } : read.state;
  const same = st && prev && st.failedSha === prev.sha;
  const mainRes = d.run('git', ['rev-parse', 'main'], d.repo, d.env);
  const mainSha = mainRes.stdout.trim();
  if (mainRes.code !== 0 || !SHA_RE.test(mainSha)) { d.out('nightly: git rev-parse main failed; no retry, retry state untouched\n'); return 0; }
  const dec = decidePrecheckRetry({ status: prev, mainSha, now: d.now(), localOffsetMin: d.localOffsetMin?.() ?? 0, retriesDone: same ? st.count : 0, ...(same && st.lastStartMs !== undefined ? { lastStartMs: st.lastStartMs } : {}) });
  d.out(`nightly: ${dec.line}\n`);
  if (dec.action !== 'retry' || !prev) return 0;
  mkdirSync(d.statusDir, { recursive: true });
  // Keyed by the failed sha the retry started from; a failed retry records a new sha, so the count is carried over.
  writeRetryState(d.statusDir, { failedSha: mainSha, count: (same ? st.count : 0) + 1, lastStartMs: d.now().getTime() });
  const code = submit(d, tier ?? tierOf(prev)); // no explicit --tier: inherit the failed row's tier, never silently the full suite
  const after = readStatus(d.statusDir);
  const ok = after?.state === 'pending';
  d.out(`nightly: precheck retry at ${mainSha.slice(0, 7)}: ${ok ? 'pass' : 'FAIL'}\n`);
  if (!ok && after) {
    const cur = readRetryState(d.statusDir);
    if (cur) writeRetryState(d.statusDir, { ...cur, failedSha: after.sha });
  }
  return code;
}

/** Facts for chooseTarget: PC-gate lastGreenSha (pc-gate-status.json, read only), its age, distance and ancestry, and the previous finished night's sha. A failed lookup leaves the field out (falls back to tip). */
function targetInput(d: Deps, tip: string, tier: NightlyTier = 'full'): Parameters<typeof chooseTarget>[0] {
  const out: Parameters<typeof chooseTarget>[0] = { tip, tier, ...(d.env[TARGET_ENV] ? { mode: d.env[TARGET_ENV] } : {}) };
  const gateDir = basename(d.statusDir) === REST_SUBDIR ? dirname(d.statusDir) : d.statusDir; // PC-gate files live in tte-gate, not in the rest tier's subdir
  const prev = readStatus(d.statusDir);
  if (prev && (prev.state === 'pass' || prev.state === 'red') && SHA_RE.test(prev.sha)) { out.prevNightSha = prev.sha; out.prevNightTier = tierOf(prev); }
  try {
    // A red PC gate: chooseTarget prefers the last PC green over the red tip (both lookups below leave it set).
    const g = JSON.parse(readFileSync(join(gateDir, 'pc-gate-status.json'), 'utf8')) as { state?: string | null; sha?: string | null };
    if (g.state === 'red' && g.sha && SHA_RE.test(g.sha)) out.gateRedSha = g.sha;
  } catch { /* no PC-gate status: no red fact */ }
  try {
    // The run ledger (the pc:greens table) first: it keeps rows the status history rotates out. Ledger rows are PC runs only (PcRun.machine is always 'pc').
    const row = newestGreen(d.now(), readLedger(join(gateDir, LEDGER_FILE)));
    if (row && SHA_RE.test(row.sha)) {
      out.lastGreen = row.sha;
      out.isAncestor = d.run('git', ['merge-base', '--is-ancestor', row.sha, tip], d.repo, d.env).code === 0;
      const c = Number.parseInt(d.run('git', ['rev-list', '--count', `${row.sha}..${tip}`], d.repo, d.env).stdout.trim(), 10);
      if (Number.isFinite(c)) out.commitsBehind = c;
      const t = Date.parse(row.finishedAt);
      if (Number.isFinite(t)) out.lastGreenAgeMs = d.now().getTime() - t;
      return out;
    }
  } catch { /* unreadable ledger: old lookup */ }
  try {
    const st = JSON.parse(readFileSync(join(gateDir, 'pc-gate-status.json'), 'utf8')) as { lastGreenSha?: string | null; sha?: string | null; state?: string | null; updatedAt?: string };
    const g = st.lastGreenSha;
    if (!g || !SHA_RE.test(g)) return out;
    out.lastGreen = g;
    out.isAncestor = d.run('git', ['merge-base', '--is-ancestor', g, tip], d.repo, d.env).code === 0;
    const n = Number.parseInt(d.run('git', ['rev-list', '--count', `${g}..${tip}`], d.repo, d.env).stdout.trim(), 10);
    if (Number.isFinite(n)) out.commitsBehind = n;
    // When the gate passed it: the status record if it is that sha, else the newest passing history row for it.
    let at = st.state === 'pass' && st.sha === g ? st.updatedAt : undefined;
    if (!at) {
      for (const l of readFileSync(join(gateDir, 'pc-gate-history.jsonl'), 'utf8').split('\n').reverse()) {
        try { const h = JSON.parse(l) as { sha?: string; state?: string; updatedAt?: string }; if (h.sha === g && h.state === 'pass') { at = h.updatedAt; break; } } catch { /* torn line */ }
      }
    }
    const ms = at ? Date.parse(at) : Number.NaN;
    if (Number.isFinite(ms)) out.lastGreenAgeMs = d.now().getTime() - ms;
  } catch { /* no PC-gate status: tip */ }
  return out;
}

/** Collect when the PC job ends (nightly-watch.ts), not only at 02:00; started before the long precheck. Never throws. */
function startWatcher(d: Deps): void {
  try {
    d.spawnDetached?.('corepack', ['pnpm', 'exec', 'tsx', join(d.repo, 'tools/ci/nightly-watch.ts'), 'watch'], d.repo, d.env);
  } catch (e) {
    d.err(`nightly: watcher not started (${e instanceof Error ? e.message : String(e)}); the 02:00 collect still runs\n`);
  }
}

/** Before the e2e is queued: gate:commit on the checked-out tip (no credentials, pushes disabled); the result goes to nightly-precheck.json. 'fail' means the caller must not submit. Never throws. */
export function precheck(d: Deps, wt: string, sha: string): 'pass' | 'fail' | 'error' {
  const pStart = d.now().toISOString();
  precheckRow(d.statusDir, 'start', sha, pStart);
  let gateCode: number | null = null; // the gate:commit exit, once known; an error after a red gate must still block the submit
  try {
    const o = d.run('git', ['remote', 'get-url', 'origin'], d.repo, d.env);
    const env = noPushEnv(d.env, originUrl(o));
    const inst = d.run('corepack', ['pnpm', 'install', '--frozen-lockfile', '--prefer-offline'], wt, env, PRECHECK_TIMEOUT_MS);
    // The hook tests read slo-status.json from TTE_SLO_DIR; the live shared one can be stale (2026-12-09), so the gate child gets a fresh empty dir (removed after, even on throw), as nightly-push does.
    let sloDir = '';
    let g = inst;
    try {
      if (inst.code === 0) {
        mkdirSync(join(d.repo, '.scratch'), { recursive: true });
        sloDir = mkdtempSync(join(d.repo, '.scratch', 'precheck-gate-slo-'));
        g = d.run('corepack', ['pnpm', 'gate:commit'], wt, { ...env, TTE_SLO_DIR: sloDir }, PRECHECK_TIMEOUT_MS);
      }
    } finally {
      if (sloDir) rmSync(sloDir, { recursive: true, force: true });
    }
    gateCode = g.code;
    const s = makePrecheck(sha, g.code === 0, d.now().toISOString(), g);
    mkdirSync(d.statusDir, { recursive: true });
    writePrecheck(d.statusDir, s);
    recordEvidence(d.statusDir, { sha, check: 'gate-commit', verdict: s.pass ? 'ok' : 'red', coverage: 'full', ranOn: 'mac-nightly', at: s.finishedAt, logRef: 'nightly-precheck.json' }, () => treeOf(d, sha));
    precheckRow(d.statusDir, 'end', sha, pStart, { endedAt: s.finishedAt, pass: s.pass, code: g.code, ...(s.pass ? {} : { reason: 'gate:commit failed' }) });
    for (const l of describePrecheck(s).slice(0, 1)) d.out(`nightly: ${l}\n`);
    return s.pass ? 'pass' : 'fail';
  } catch (e) {
    d.err(`nightly: precheck gate:commit not recorded (${e instanceof Error ? e.message : String(e)})\n`);
    recordEvidence(d.statusDir, { sha, check: 'gate-commit', verdict: 'infra-lost', coverage: 'partial', ranOn: 'mac-nightly', at: d.now().toISOString(), logRef: 'nightly-precheck.json' }, () => treeOf(d, sha));
    precheckRow(d.statusDir, 'end', sha, pStart, { endedAt: d.now().toISOString(), pass: false, reason: 'precheck error' });
    // A known-red gate blocks the submit even when the bookkeeping threw; a thrown gate run (result unknown) keeps its 'error' (nightly-e2e-cli test).
    return gateCode !== null && gateCode !== 0 ? 'fail' : 'error';
  }
}

/** Evidence verdict of a collected run (shadow): pass/red as stated; a run with no report is infra-lost or not-run by its exit code (exitToResult), never blindly not-run. */
export function collectVerdict(state: string, exit: number | null): Verdict {
  if (state === 'pass') return 'ok';
  if (state === 'red') return 'red';
  const v = exit === null ? 'not-run' : exitToResult(exit).verdict;
  return v === 'infra-lost' ? 'infra-lost' : 'not-run';
}

/** `git rev-parse <sha>^{tree}`; '' on any failure (the evidence writer then skips the row). */
function treeOf(d: Deps, sha: string): string {
  if (sha === '') return ''; // never build a bare `^{tree}` from an unresolved sha
  const r = d.run('git', ['rev-parse', `${sha}^{tree}`], d.repo, d.env);
  return r.code === 0 ? r.stdout.trim() : '';
}

/** Free RAM (MB) and disk (GB) of the repo's volume; the disk field is left out when unreadable. */
function freeResources(repo: string): { freeRamMb: number; freeDiskGb?: number } {
  const freeRamMb = freemem() / 1048576;
  try {
    const f = statfsSync(repo);
    return { freeRamMb, freeDiskGb: (f.bavail * f.bsize) / 1073741824 };
  } catch {
    return { freeRamMb };
  }
}

export function collect(d: Deps): number {
  const prev = readStatus(d.statusDir);
  const bad = prev ? '' : statusProblem(d.statusDir);
  if (bad) {
    // Never overwrite the file: it may be the only record of a pending PC job.
    d.err(`nightly: corrupt status ${statusPath(d.statusDir)}: ${bad.slice(0, 200)}; not collecting (exit ${String(COLLECT_CORRUPT_STATUS)})\n`);
    // Shadow evidence: the run's result is unreadable, so it is infra-lost with partial coverage (never ok, never red). The sha is main's tip (the pending sha is in the corrupt file).
    const sha = d.run('git', ['rev-parse', 'main'], d.repo, d.env).stdout.trim();
    recordEvidence(d.statusDir, { sha, check: 'e2e-full', verdict: 'infra-lost', coverage: 'partial', ranOn: 'pc', at: d.now().toISOString(), logRef: 'nightly-status.json' }, () => treeOf(d, sha));
    return COLLECT_CORRUPT_STATUS;
  }
  if (!prev || prev.state !== 'pending') {
    d.out(`nightly: nothing to collect (${prev ? prev.state : 'no status'})\n`);
    return 0;
  }
  const wt = resolve(d.repo, WT_REL);
  const jsonOut = join(d.statusDir, 'nightly-results.json');
  rmSync(jsonOut, { force: true });
  const r = routerCmd(d, existsSync(wt) ? wt : d.repo, ['--pc-attach', prev.rawId], { PLAYWRIGHT_JSON_OUTPUT_FILE: jsonOut });
  let results;
  if (existsSync(jsonOut)) {
    try {
      results = parseResults(JSON.parse(readFileSync(jsonOut, 'utf8')) as unknown);
    } catch {
      results = undefined;
    }
  }
  const logDir = join(existsSync(wt) ? wt : d.repo, '.scratch', 'remote-e2e', prev.rawId);
  const logs = existsSync(logDir) ? readdirSync(logDir).filter((f) => /^e2e-server.*\.log$/.test(f)).map((f) => readFileSync(join(logDir, f), 'utf8')) : [];
  const hp = historyPath(d.statusDir);
  const hist = existsSync(hp) ? readFileSync(hp, 'utf8').split('\n').filter(Boolean) : [];
  const res = freeResources(d.repo);
  const died = results ? [] : diedBeforeReport({ exit: r.code, logText: `${r.stdout}\n${r.stderr}`, ...res, scrub: redact });
  if (died.length > 0) d.alarm?.(lostAlarm(d.now(), r.code, `no report; free RAM ${String(Math.round(res.freeRamMb))} MB`));
  const next = finishStatus(prev, r.code, results, loadKnownRed(d.repo), d.now().toISOString(), ranOnLine(`${r.stdout}\n${r.stderr}`), prevTotalFromHistory(hist, tierOf(prev)), countPreviewExited(logs), results ? undefined : tailLines(r.stderr, redact), died);
  writeStatus(d.statusDir, next);
  if (next.state !== 'pending') {
    const knownRed = next.state === 'red' && next.failed.length > 0 && next.unrecorded.length === 0;
    recordEvidence(d.statusDir, { sha: next.sha, check: 'e2e-full', verdict: collectVerdict(next.state, next.exit), coverage: tierOf(next), ranOn: next.ranOn !== '' ? next.ranOn : 'pc', at: next.finishedAt, logRef: 'nightly-results.json', ...(knownRed ? { knownRed: true } : {}) }, () => treeOf(d, next.sha));
  }
  e2eEnd(d.statusDir, next);
  if (next.state !== 'pending') {
    // One ledger row per collected run (upsert by raw job id, so a re-collect is a no-op). e2eEnd above owns the runs.jsonl end row, so no mirror. Never breaks collect.
    try { upsert(join(d.statusDir, LEDGER_FILE), fromNightly(next), undefined, { noMirror: true }); } catch { /* the ledger is advisory */ }
  }
  if (next.state === 'pass') {
    // A full green run makes known-red entries closable. The tracked file is NOT edited here (a dirty main checkout can block the push): the proposal goes to the status dir. Never breaks collect, no effect on red.
    try {
      const closed = proposeClose(d.repo, d.statusDir, { sha: next.sha, finishedAt: next.finishedAt }, gitIsAfter(d.repo), tierSpecs(tierOf(next)));
      if (closed.length > 0) d.out(`known-red: ${String(closed.length)} entries closable after the green run; in a worktree run 'tsx tools/ci/known-red.ts close' and commit\n`);
    } catch { /* no known-red file or unreadable: nothing to close */ }
  }
  if (died.length > 0) {
    try { addNotice(d.statusDir, { at: d.now(), sha: prev.sha, failed: ['nightly e2e died before report'], redmain: false, detail: died.slice(0, 11) }); } catch { /* a notice must never break collect */ }
  }
  for (const l of describeStatus(next, d.now().getTime())) d.out(`${l}\n`);
  // A collect that ends "PC job lost" is no longer waiting for the 00:15/01:15 submit-retry: decideResubmit decides now (probe, one per night, 07:00 deadline).
  if (isJobLost(next)) submitRetryOn(d, tierOf(next));
  return 0;
}

/** Collect the weekly rest run from its own status dir; an unrecorded red or a not-run files a red notice and a Monitor line. Never pushes. */
export function collectRest(d: Deps): number {
  const rd = restDeps(d);
  const before = readStatus(rd.statusDir);
  const code = collect(rd);
  const st = readStatus(rd.statusDir);
  if (st && before?.state === 'pending' && st.state !== 'pending') {
    const line = restAlarmLine(d.now(), st);
    if (line) {
      d.alarm?.(line);
      const failed = st.state === 'red' ? st.unrecorded.map((t) => `rest: ${t.title}`) : [`rest e2e not-run: ${st.reason}`];
      try { addNotice(d.statusDir, { at: d.now(), sha: st.sha, failed, redmain: false }); } catch { /* a notice must never break collect */ }
    }
  }
  return code;
}

function verdictLineOf(d: Deps): string {
  const git = (...a: string[]): RunResult => {
    try { return d.run('git', a, d.repo, d.env); } catch { return { code: 1, stdout: '', stderr: '' }; } // a fake or broken runner only drops the git facts
  };
  let lines: string[] = [];
  try { lines = readFileSync(historyPath(d.statusDir), 'utf8').split('\n').filter(Boolean); } catch { /* no history yet */ }
  const green = lastCleanRun(lines, '')?.sha;
  const ahead = git('rev-list', '--count', 'origin/main..main');
  const n = Number(ahead.stdout.trim());
  const originIso = git('log', '-1', '--format=%cI', 'origin/main');
  return verdictLine({
    ...(green ? { greenSha: green, originIsAncestor: git('merge-base', '--is-ancestor', 'origin/main', green).code === 0, greenInOrigin: git('merge-base', '--is-ancestor', green, 'origin/main').code === 0 } : {}),
    ...(ahead.code === 0 && Number.isInteger(n) ? { ahead: n } : {}),
    ...(originIso.code === 0 && originIso.stdout.trim() ? { originCommitIso: originIso.stdout.trim(), nowMs: d.now().getTime() } : {}),
  });
}

/** ideas/done/*.md touched since the run (one git log; newest commit per file wins); git failure gives none, so the reds stay unclassified. */
function readDoneIdeas(d: Deps, sinceIso: string): DoneIdea[] {
  const r = d.run('git', ['log', `--since=${sinceIso}`, '--name-only', '--format=%x01%h %cI', '--', 'ideas/done'], d.repo, d.env);
  if (r.code !== 0) return [];
  const seen = new Map<string, { sha: string; mergedAt: string }>();
  for (const block of r.stdout.split('\x01').slice(1)) {
    const [head = '', ...files] = block.split('\n');
    const [sha, mergedAt] = head.trim().split(' ');
    if (!sha || !mergedAt) continue;
    for (const f of files.map((x) => x.trim()).filter((x) => x.endsWith('.md'))) if (!seen.has(f)) seen.set(f, { sha, mergedAt });
  }
  const out: DoneIdea[] = [];
  for (const [f, v] of seen) {
    try { out.push({ slug: basename(f, '.md'), text: readFileSync(join(d.repo, f), 'utf8'), ...v }); } catch { /* deleted or unreadable */ }
  }
  return out;
}

/** Stored "open PC gate red" blockers whose red a later PC green descends from are history; ledger unreadable keeps them. */
function pruneStaleRedBlockers(d: Deps, blockers: readonly string[]): string[] {
  try {
    const legacy = readLedger(join(d.statusDir, LEDGER_FILE));
    const led = loadLedger(d.statusDir);
    const rows = led.ok ? pcRows(legacy, led).rows : legacy;
    return dropSupersededRedBlockers(blockers, rows, (a, b) => d.run('git', ['merge-base', '--is-ancestor', a, b], d.repo, d.env).code === 0);
  } catch { return [...blockers]; }
}

export function status(d: Deps): number {
  let fx: FixStatus | undefined;
  try {
    const v = JSON.parse(readFileSync(join(d.statusDir, 'nightly-fix-status.json'), 'utf8')) as FixStatus;
    fx = v.schema === 1 ? v : undefined;
  } catch {
    /* no fix report yet */
  }
  // The same one-screen text as nightly-morning-report.md.
  const st = readStatus(d.statusDir);
  const touchedSince = st && SHA_RE.test(st.sha) ? makeTouchedSince((args) => { const r = d.run('git', args, d.repo, d.env); if (r.code !== 0) throw new Error(r.stderr); return r.stdout; }, st.sha) : undefined;
  const fixedBy = st?.state === 'red' ? makeFixedBy(readDoneIdeas(d, st.finishedAt), st.finishedAt) : undefined;
  d.out(`${verdictLineOf(d)}\n`);
  for (const l of morningReport({ status: st, fix: fx, push: readPushStatus(d.statusDir), nowMs: d.now().getTime(), touchedSince, fixedBy, pruneBlockers: (bs) => pruneStaleRedBlockers(d, bs) })) d.out(`${l}\n`);
  const checked = readPrecheckChecked(d.statusDir);
  if (checked && 'kind' in checked) d.out(`precheck: unreadable ${checked.file}: ${checked.why}\n`);
  const pre = checked && 'kind' in checked ? undefined : checked;
  const named = pre && !pre.pass ? precheckTestFiles(pre.failing) : [];
  const gone = named.length > 0 && named.every((f) => !existsSync(join(d.repo, f)));
  if (gone) d.out('precheck: stale: failing test file deleted (' + named.join(', ') + ')\n');
  else for (const l of describePrecheck(pre)) d.out(`${l}\n`);
  if (pre && !pre.pass && !gone && SHA_RE.test(pre.sha)) {
    const r = d.run('git', ['rev-list', '--count', `${pre.sha}..main`], d.repo, d.env);
    const n = r.code === 0 ? Number.parseInt(r.stdout.trim(), 10) : Number.NaN;
    const note = staleRedNote(pre.sha, pre.finishedAt, Number.isFinite(n) ? n : undefined, d.now().getTime());
    if (note) d.out(`${note}\n`);
    const head = d.run('git', ['rev-parse', 'main'], d.repo, d.env);
    const rerun = (f: readonly string[]): boolean => d.run('corepack', ['pnpm', 'exec', 'vitest', 'run', ...f], d.repo, d.env, 10 * 60_000).code === 0;
    const line = head.code === 0 ? precheckRerunLine(pre.sha, head.stdout.trim(), precheckTestFiles(pre.failing), rerun) : undefined;
    if (line) d.out(`${line}\n`);
  }
  return 0;
}

export function main(argv: readonly string[], d: Deps): number {
  const args = argv.filter((a) => a !== '--');
  const cmd = args[0];
  const USAGE = 'usage: nightly-e2e.ts <submit|submit-retry|collect|status> [--tier full|important|rest]\n';
  // Only --tier (and its value) may follow the command: --dry-run or --help must never fall through to a real submit.
  const rest = args.slice(1);
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i] as string;
    if (a.startsWith('--tier=')) continue;
    if (a === '--tier' && i + 1 < rest.length) { i++; continue; }
    d.err(USAGE);
    return 2;
  }
  const ti = args.findIndex((a) => a === '--tier' || a.startsWith('--tier='));
  const raw = ti < 0 ? 'important' : (args[ti] as string).startsWith('--tier=') ? (args[ti] as string).slice(7) : args[ti + 1];
  if (!NIGHTLY_TIERS.includes(raw as NightlyTier)) {
    d.err('nightly: --tier is full, important or rest\n');
    return 2;
  }
  const tier = raw as NightlyTier;
  // The rest tier keeps its own status dir (nightly-rest.ts): it must not overwrite or feed the nightly's status and push decision.
  if (cmd === 'submit') return submit(tier === 'rest' ? restDeps(d) : d, tier);
  if (cmd === 'submit-retry') return submitRetry(d, ti < 0 ? undefined : tier);
  if (cmd === 'collect') return tier === 'rest' ? collectRest(d) : collect(d);
  if (cmd === 'status') return status(d);
  d.err(USAGE);
  return 2;
}

function realDeps(): Deps {
  const repo = resolve(import.meta.dirname, '../..');
  const run = (cmd: string, args: readonly string[], cwd: string, env: Env, timeoutMs?: number): RunResult => {
    const r = spawnSync(cmd, [...args], { cwd, env: env as NodeJS.ProcessEnv, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...(timeoutMs ? { timeout: timeoutMs, killSignal: 'SIGKILL' as const } : {}) });
    return { code: r.status ?? 1, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
  };
  const common = run('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], repo, process.env).stdout.trim();
  return {
    env: process.env,
    repo,
    statusDir: join(common, 'tte-gate'),
    now: () => new Date(),
    localOffsetMin: () => osOffsetMin(osLocalMinutes(), new Date()),
    run,
    alarm: fileAlarmWriter(process.env),
    spawnDetached: (cmd, args, cwd, env) => {
      const log = openSync(join(common, 'tte-gate', 'nightly-watch.log'), 'a');
      spawn(cmd, [...args], { cwd, env: env as NodeJS.ProcessEnv, detached: true, stdio: ['ignore', log, log] }).unref();
    },
    out: (s) => process.stdout.write(s),
    err: (s) => process.stderr.write(s),
  };
}

if (process.argv[1]?.endsWith('nightly-e2e.ts')) {
  const d = realDeps();
  const log = join(d.statusDir, 'nightly.log');
  mkdirSync(d.statusDir, { recursive: true });
  const tee = (w: (s: string) => void) => (s: string): void => {
    w(s);
    appendFileSync(log, redact(s));
  };
  process.exit(main(process.argv.slice(2), { ...d, out: tee(d.out), err: tee(d.err) }));
}

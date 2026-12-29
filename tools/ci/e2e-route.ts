/**
 * The e2e router behind `pnpm e2e`, `e2e:smoke`, `e2e:pages`, `e2e:flake`, `e2e:remote` and `e2e:local`:
 *   tsx tools/ci/e2e-route.ts <run|smoke|pages|flake> [router flags] [-- playwright args]
 * With a remote configured (TTE_REMOTE, else `git config tte.remote`: an ssh alias) the PC is the first choice: a cached probe
 * (pc-probe.ts) and the pure decision function (pc-decide.ts) pick the next step in a loop: run on the PC (snapshot via
 * pc-snapshot.ts, job via pc-job.ts, upload and follow via pc-remote.ts, results copied to .scratch/remote-e2e/<id>/), wait, or
 * fall back to the Mac. Only SHORT runs (<= 150 tests incl. repeats; run/smoke/pages; not --pc, --pc-detach, --full or a full
 * lane) may fall back, through the browser slot (tools/ci/browser-slot.ts) with a FALLBACK banner and a Mac load guard. Never the
 * Mac after a PC exit 0 or 1. Policy: `--pc-fallback <mac|wait|fail>` or TTE_E2E_FALLBACK (default wait: a busy PC is waited for; mac only when asked; --pc/--pc-detach force fail).
 * Without a remote, or with CI or `--list`, the old local behaviour runs unchanged. `--local` and TTE_E2E_LOCAL=1 are refused while
 * a remote is configured unless TTE_ALLOW_MAC_E2E=1. Env: TTE_MAC_LOAD_MAX (14), TTE_MAC_LOAD_WAIT_SEC (900), TTE_PC_BUSY_WAIT_SEC
 * (600), TTE_E2E_RETRY_89_SEC (300, extra wait-and-retry before exit 89; 0 = off), TTE_PC_WAIT_SEC (0: a down PC is exit 94 at once; N waits up to N s), TTE_PC_PROBE_TTL_SEC (60). Router flags are exact tokens (a value also as --flag=value): --pc --local --smoke --full
 * --workers N --pc-lane <short|full> --pc-include <p> --pc-fetch <p> --pc-detach --pc-attach <id> --pc-cancel <id> --pc-jobs
 * --pc-status --pc-fallback <p> --pc-only. PC only is the default (owner 2026-12-01; `--pc-only` or TTE_E2E_PC_ONLY=1 say it explicitly; only TTE_ALLOW_MAC_E2E=1 lifts it): never falls back to the Mac (a down PC exits 94 at once unless TTE_PC_WAIT_SEC is set, and a stop while down gives 94, not 130; busy 95, frames 96, setup 97 pass through); TTE_ALLOW_MAC_E2E stays separate and never lifts it.
 * `-h`/`--help` prints the usage (e2e-route-usage.ts) and exits 0; a flag neither the router nor Playwright knows is exit 98, never submitted.
 * Exit codes: Playwright's 0/1, 2 usage, 3 upload, 89 no runner (PC unavailable and the Mac too loaded), 92 bundle, 93 job lost,
 * 94 PC unreachable, 95 PC busy, 96 frames, 97 PC needs setup, 99 a green PC run tested another sha than the worktree HEAD, or recorded no sha at all (not proof), 124 hard timeout, 255 ssh given up. Last line on stderr (remote
 * configured): `e2e ran on: PC (job <id>, <lane> lane, sha <7>, <local ISO time>) -> exit N` or `e2e ran on: Mac (fallback: <reason>, sha <7>, <time>) -> exit N`;
 * a WARN line precedes it when the tested sha is not the worktree HEAD (unless the tree is the same).
 * Exit 89 is retried by e2e-retry.ts (TTE_E2E_RETRY_89, default 3 extra attempts, TTE_E2E_RETRY_89_WAIT_SEC 120); never switches machine.
 * Output is redacted (addresses, user@host, home paths). Plan: ~/claudetmp/plans/pc-first-fallback-plan.md (F3).
 */
import { diedBeforeReport, printFailureSummary } from './e2e-failure-detail';
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { freemem, loadavg } from 'node:os';
import { resolve } from 'node:path';
import { decide, DEFAULT_LIMITS, macEligible, type Ask, type History, type Limits, type PcView, type Policy, type Step } from './pc-decide';
import { renderJob } from './pc-job';
import { lanesSerial } from './pc-lane-concurrency';
import { PcError } from './pc-remote';
import { flagFileFor, flagVerdict } from './pc-flag';
import { cacheFile, probe as realProbe, keyOf, noteExit, readCache, writeCache } from './pc-probe';
import { logPathFor } from './e2e-server-policy';
import { redact, remoteAlias } from './redact';
import { planSource } from './pc-snapshot';
import { queueClient } from '../gpu-queue/client';
import { ciSet, LINE_FILTER_EXIT, LineFilterError, parseArgs, route, UsageError, type Env, type Parsed } from './e2e-route-args';
import { missingLineSpecs } from './e2e-route-spec-line';
import { kindArgs, pickLane, realCount, SPEC_FILE, testsOf, type Counter } from './e2e-route-lanes';
import { SHORT_BUSY_WAIT_SEC, unknownFlags, USAGE, wantsHelp } from './e2e-route-usage';
import { defaultRemote, printServerTrouble, runPc, type Deps, type Note } from './e2e-route-remote';
import { viaQueue, queueEnabled, runQueued, QueueBusy, QueueUnavailable } from './e2e-route-remote';
import { registerBgjob } from './e2e-bgjob';
import { headMismatchTag, headWarnAtSubmit, ranOnTail, shaMismatch } from './e2e-run-sha';
import { retryOn89, retryOpts } from './e2e-retry';
import { appendE2eRed } from './e2e-red-inbox';
import { callerJobEnv } from './e2e-route-env';
import { e2eResult, RUN_SHA_MISMATCH, type E2eMachine } from './e2e-result';

export type { Kind, Parsed, Route } from './e2e-route-args';
export { parseArgs, route, UsageError, LineFilterError, LINE_FILTER_EXIT } from './e2e-route-args';
export { repeatOf, testsOf, pickLane } from './e2e-route-lanes';
export type { Counter } from './e2e-route-lanes';
export { serverTrouble, summarize, newId, buildSpec, runRemote, viaQueue, queueEnabled, runQueued, QueueBusy, runPc, copyShots, PC_SHOT_DIR } from './e2e-route-remote';
export type { Summary, Deps, Note, RemoteOpts } from './e2e-route-remote';
export { redact, remoteAlias };

/** What a run learned about where and on which sha it ran; feeds .scratch/e2e-result.json (idea e2e-router-writes-result). */
export interface RunInfo {
  machine: E2eMachine;
  lane: string;
  /** 'requested X, ran Y' from the PC job, when the shas differed. */
  shaMismatch?: string | undefined;
  /** The job tested a sha that is neither the worktree HEAD nor its tree (or the job reported another sha than requested): a green exit becomes 99. */
  badSha?: boolean;
  /** The sha the PC job tested, kept only when it is not HEAD nor a same-tree snapshot (badSha): the result file and red inbox name it, never HEAD. */
  badRanSha?: string | undefined;
  /** HEAD captured when the run started (before any submit): the proof sha is judged against this, not the HEAD at the end of the run. */
  submitHead?: string | undefined;
}
export const RESULT_FILE = '.scratch/e2e-result.json';

/** Write the typed result at exit. A sha mismatch is code 99 (not-run), whatever the exit code said. Never throws. */
export function writeE2eResult(cwd: string, code: number, info: RunInfo): void {
  try {
    const g = spawnSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8' });
    const head = info.submitHead ?? (g.status === 0 ? g.stdout.trim() : 'unknown');
    const ran = info.badRanSha ?? /ran ([0-9a-f]{7,40})/.exec(info.shaMismatch ?? '')?.[1];
    const r = e2eResult(ran && ran !== head ? RUN_SHA_MISMATCH : code, { runSha: ran ?? head, headSha: head, machine: info.machine, lane: info.lane });
    mkdirSync(resolve(cwd, '.scratch'), { recursive: true });
    writeFileSync(resolve(cwd, RESULT_FILE), `${JSON.stringify(r, null, 2)}\n`);
    appendE2eRed(cwd, code, { machine: info.machine, lane: info.lane, sha: ran ?? head });
  } catch {
    /* the result file is advisory; never change the exit code */
  }
}

let signalsHooked = false;
/** The Mac run through the browser slot. With a `reason` this is a fallback: a banner says so. */
export function runLocal(p: Parsed, env: Env = process.env, reason?: string, macLoad?: number): Promise<number> {
  const json = env['PLAYWRIGHT_JSON_OUTPUT_FILE'] && p.kind !== 'flake' && p.kind !== 'vitest-browser' && !p.rest.some((a) => a.startsWith('--reporter'));
  const base = p.kind === 'vitest-browser' ? ['vitest', 'run', '--project', 'browser', ...p.rest] : p.kind === 'flake' ? ['tsx', 'tools/ci/e2e-flake.ts', ...p.rest] : ['playwright', 'test', ...kindArgs(p), ...(p.workers ? [`--workers=${String(p.workers)}`] : [])];
  const cmd = json ? [...base, '--reporter=list,html,json,./tools/ci/e2e-reporter.ts'] : base;
  if (reason) {
    const lim = env['TTE_MAC_LOAD_MAX'] ?? String(DEFAULT_LIMITS.macLoadMax);
    process.stderr.write(`!!! E2E FALLBACK -> MAC: ${redact(reason)}. Mac load ${macLoad === undefined ? '?' : macLoad.toFixed(1)}/${lim}. Short run only. Say so in your report.\n`);
  }
  const since = new Date().toISOString();
  return new Promise((res) => {
    const c = spawn('tsx', ['tools/ci/browser-slot.ts', '--', ...cmd], { stdio: 'inherit' });
    if (!signalsHooked) {
      signalsHooked = true;
      for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => c.kill(s));
    }
    c.on('close', (code, sig) => {
      const rc = code ?? (sig ? 128 : 1);
      if (rc !== 0 && p.kind !== 'flake') printServerTrouble(logPathFor(env), since, (x) => process.stderr.write(x));
      res(rc);
    });
    c.on('error', (e) => {
      process.stderr.write(`e2e local spawn failed: ${redact(e.message)}\n`);
      res(1);
    });
  });
}

function noteLocal(cwd: string): void {
  const load = loadavg()[0]?.toFixed(1) ?? '?';
  process.stderr.write(`Mac browser e2e (load ${load})\n`);
  const g = spawnSync('git', ['rev-parse', '--git-common-dir'], { cwd, encoding: 'utf8' });
  if (g.status === 0) appendFileSync(resolve(cwd, g.stdout.trim(), 'tte-e2e-local.log'), `${new Date().toISOString()} load ${load} ${cwd.split('/').pop() ?? ''}\n`);
}

const git1 = (cwd: string, ...a: string[]): string | undefined => {
  const g = spawnSync('git', a, { cwd, encoding: 'utf8' });
  return g.status === 0 ? g.stdout.trim() : undefined;
};
const headOf = (cwd: string): string | undefined => git1(cwd, 'rev-parse', 'HEAD');
/** The parent (base) of the tested snapshot commit; undefined when unknown (not in this clone, or a root commit). */
const baseOf = (d: Deps, cwd: string, ran: string | undefined): string | undefined => (ran ? (d.parentOf ?? ((s: string) => git1(cwd, 'rev-parse', `${s}^`)))(ran, cwd) : undefined);

/** Prints the WARN when the tested sha is not the worktree HEAD (a snapshot of the same tree is fine). */
function warnHead(d: Deps, cwd: string, ran: string | undefined, submitHead: string | undefined): boolean {
  const head = submitHead ?? headOf(cwd);
  const treeRan = ran ? (d.treeOf ?? ((s: string) => git1(cwd, 'rev-parse', `${s}^{tree}`)))(ran, cwd) : undefined;
  const w = headWarnAtSubmit(ran, head, headOf(cwd), treeRan !== undefined && head !== undefined && treeRan === git1(cwd, 'rev-parse', `${head}^{tree}`), baseOf(d, cwd, ran));
  if (w) d.err.write(`${w}\n`);
  return w !== undefined;
}

/** The worktree HEAD when the tested sha is a different commit with the same tree (a snapshot of the worktree), else undefined; feeds the `= snapshot of HEAD` note on the `e2e ran on:` line. */
function snapshotHead(d: Deps, cwd: string, ran: string | undefined, submitHead: string | undefined): string | undefined {
  const head = submitHead ?? headOf(cwd);
  if (!ran || !head || !shaMismatch(head, ran)) return undefined;
  const treeRan = (d.treeOf ?? ((s: string) => git1(cwd, 'rev-parse', `${s}^{tree}`)))(ran, cwd);
  return treeRan !== undefined && treeRan === git1(cwd, 'rev-parse', `${head}^{tree}`) ? head : undefined;
}

/** A green PC run that tested another sha than the worktree HEAD is exit 99 (RUN_SHA_MISMATCH), never a pass (idea remote-e2e-tests-worktree-head). Non-zero codes stay. */
const shaGate = (code: number, bad: boolean | undefined): number => (code === 0 && bad ? RUN_SHA_MISMATCH : code);

/** A PC job that finished green without recording any sha is not proof either (idea e2e-route-unknown-sha-is-red): pc-job.ts records a sha or a reason on every path, so green with none means an old job script or a lost status.json. */
const unknownSha = (note: Note, code: number): boolean => code === 0 && !!note.id && note.noSha === true;

/** Everything the decide loop touches outside the PC transport; tests replace it. */
export interface Io {
  /** `fresh` skips the cache. */
  probe(fresh: boolean): Promise<PcView>;
  noteExit(code: number): void;
  macLoad(): number | undefined;
  sleep(sec: number, signal?: AbortSignal): Promise<void>;
  local(p: Parsed, reason: string, macLoad: number | undefined): Promise<number>;
}

/** Env numbers are plain decimals only: `0x10`, `1e2`, `-5`, ' 4' and '' fall back to the default (idea e2e-route-limits-env-strict). Decimals stay: macLoadMax is a load average. */
const num = (v: string | undefined, dflt: number): number => (v !== undefined && /^\d+(\.\d+)?$/.test(v) && Number.isFinite(Number(v)) ? Number(v) : dflt);
export function limitsOf(env: Env): Limits {
  const d = DEFAULT_LIMITS;
  return {
    ...d,
    macLoadMax: num(env['TTE_MAC_LOAD_MAX'], d.macLoadMax),
    macLoadWaitSec: num(env['TTE_MAC_LOAD_WAIT_SEC'], d.macLoadWaitSec),
    pcBusyWaitSec: num(env['TTE_PC_BUSY_WAIT_SEC'], d.pcBusyWaitSec),
  };
}
export function policyOf(p: Parsed, env: Env): Policy {
  if (p.fallback) return p.fallback;
  const v = env['TTE_E2E_FALLBACK']?.trim();
  if (!v) return 'wait'; // owner 2026-11-29/30: a busy PC is waited for; the Mac only runs e2e when asked (TTE_E2E_FALLBACK=mac)
  if (v !== 'mac' && v !== 'wait' && v !== 'fail') throw new UsageError('TTE_E2E_FALLBACK is mac, wait or fail');
  return v;
}

/** After these PC exits the call is over; no fresh probe is needed. */
const RETRY_89_SEC = 300;
const RETRY_89_SLICE_SEC = 30;
const FINAL_EXITS = [0, 1, 2, 124, 130];

/**
 * The queue branch of runRouted: no probe, no wait, no Mac for the full lane. The short lane with a Mac allowed (`maxWaitSec`)
 * cancels its own job when the lane stays busy and returns 'busy' so the decide loop can fall back.
 */
async function routeQueued(p: Parsed, env: Env, cwd: string, d: Deps, signal?: AbortSignal, lane: 'short' | 'full' = 'full', maxWaitSec?: number, sleep?: Io['sleep'], info?: RunInfo): Promise<number | 'busy' | 'direct'> {
  const note: Note = {};
  let code: number;
  try {
    code = await runQueued(p, env, cwd, d, note, signal, { lane, ...(maxWaitSec === undefined ? {} : { maxWaitSec }), ...(sleep ? { sleep: (s: number) => sleep(s, signal) } : {}) });
  } catch (e) {
    if (e instanceof QueueUnavailable) {
      d.err.write(`${redact(e.message)}; using the direct path\n`);
      return 'direct';
    }
    if (e instanceof QueueBusy) {
      d.err.write(`${redact(e.message)}\n`);
      return 'busy';
    }
    if (!(e instanceof PcError || e instanceof UsageError)) throw e;
    d.err.write(`${redact(e.message)}\n`);
    code = e instanceof PcError ? e.code : 2;
  }
  if (info && note.shaMismatch) info.shaMismatch = note.shaMismatch;
  if (note.id && info) {
    info.badSha = warnHead(d, cwd, note.ran, info?.submitHead) || !!note.shaMismatch || unknownSha(note, code);
    if (info.badSha) info.badRanSha = note.ran;
    code = shaGate(code, info.badSha);
  }
  d.err.write(`e2e ran on: ${note.id ? `PC (queue job ${note.submitted ? `raw-${note.submitted}` : 'unknown'}${note.id && note.submitted && note.id.replace(/^raw-/, '') !== note.submitted ? ` [server reused ${note.id}: sha and time are that run's]` : ''}, ${lane} lane, ${ranOnTail(note.ran, new Date(), note.shaReason, snapshotHead(d, cwd, note.ran, info?.submitHead))})${note.shaMismatch ? ` [sha mismatch: ${note.shaMismatch}]` : info?.badRanSha ? headMismatchTag(note.ran, info?.submitHead ?? headOf(cwd), baseOf(d, cwd, note.ran)) : ''}` :'nowhere (queue job not submitted)'} -> exit ${String(code)}\n`);
  return code;
}

/** Exit code when stopped from outside: 94 if the last probe said the PC was down (so the caller can tell down from interrupted), else 130. */
const abortCode = (view: PcView | undefined): number => (view?.state === 'down' ? 94 : 130);

/** The decide loop for a run (not admin): probe, decide, then run on the PC, run on the Mac or wait, until a final exit. */
export async function runRouted(p: Parsed, env: Env, cwd: string, d: Deps, io: Io, signal?: AbortSignal): Promise<number> {
  const info: RunInfo = { machine: 'pc', lane: p.lane ?? (p.full ? 'full' : 'short') };
  info.submitHead = headOf(cwd);
  const code = await runRoutedCore(p, env, cwd, d, io, signal, info);
  writeE2eResult(cwd, code, info);
  return code;
}

async function runRoutedCore(p: Parsed, env: Env, cwd: string, d: Deps, io: Io, signal: AbortSignal | undefined, info: RunInfo): Promise<number> {
  // A down PC is not waited for unless TTE_PC_WAIT_SEC asks (owner 2026-11-30: two builders burned 10 min on a 360 s wait that ended in 130).
  const limits: Limits = { ...limitsOf(env), pcWaitMaxSec: num(env['TTE_PC_WAIT_SEC'], 0) };
  const policy = policyOf(p, env);
  // Explicit spec files pin the lane too: a small named run must not spill into the full lane and queue behind full runs (e2e-one-spec-full-lane).
  const forced = p.lane !== undefined || p.full || p.rest.some((a) => SPEC_FILE.test(a));
  const memo = new Map<string, number | undefined>();
  const count: Counter = (a) => {
    const k = a.join('\u0000');
    if (!memo.has(k)) memo.set(k, d.count(a));
    return memo.get(k);
  };
  const tests = p.lane === 'full' || p.full ? undefined : testsOf(p, count);
  const lane = pickLane(p, count);
  info.lane = lane;
  const late = lateSubmitWarning(lane, p.kind, new Date());
  if (late) d.err.write(`${late}\n`);
  // owner 2026-12-01: PC only by default for every lane; only the coordinator's TTE_ALLOW_MAC_E2E=1 lifts it.
  const pcOnly = p.pcOnly === true || env['TTE_E2E_PC_ONLY'] === '1' || env['TTE_ALLOW_MAC_E2E'] !== '1';
  const macFallback = policy === 'mac' && p.mode !== 'pc' && !p.detach && !pcOnly;
  let queueBusy = false;
  // The short lane needs a queue client (the real main builds one by default); without it the direct path runs as before.
  if (viaQueue(env, lane) && (lane === 'full' || d.queue)) {
    const short = lane === 'short';
    // Short lane without a Mac fallback waits a bounded time too (owner 2026-12-16: 55-75 min waits behind long holders); then 'busy, owed', never the Mac.
    const bound = short ? (macFallback ? limits.pcBusyWaitSec : num(env['TTE_E2E_SHORT_BUSY_WAIT_SEC'], SHORT_BUSY_WAIT_SEC)) : undefined;
    const r = await routeQueued(p, env, cwd, d, signal, short ? 'short' : 'full', bound, io.sleep, info);
    if (r === 'busy' && !macFallback) {
      d.err.write(`e2e busy, owed: short lane still queued after ${String(bound)} s; the job was cancelled and the run is owed (exit 95, no Mac fallback)\n`);
      return 95;
    }
    if (r === 'busy') queueBusy = true;
    else if (r !== 'direct') return r;
  }
  const ask: Ask = { kind: p.kind, tests, lane, laneForced: forced, pc: p.mode === 'pc', detach: p.detach, policy, allowMac: env['TTE_ALLOW_MAC_E2E'] === '1', pcOnly, besideFull: !lanesSerial(env, cwd) };
  const macOk = policy === 'mac' && macEligible(ask, limits);
  const h: History = { pcAttempts: 0, macAttempts: 0 };
  let waited = queueBusy ? limits.pcBusyWaitSec : 0;
  let retry89Left = num(env['TTE_E2E_RETRY_89_SEC'], RETRY_89_SEC);
  let fresh = false;
  let view: PcView | undefined = queueBusy ? { state: 'busy', why: 'load', lanes: { short: 'busy', full: 'busy', unit: 'idle' }, gpuJobs: 0, young: false } : undefined;
  let lastId: string | undefined;
  let ranOn = 'nowhere';
  let code = 2;
  for (;;) {
    if (signal?.aborted) {
      code = abortCode(view);
      break;
    }
    const last = h.last;
    const reprobe = last?.where === 'pc' ? !FINAL_EXITS.includes(last.exit) : last?.where === 'mac' && last.exit === 75;
    if (!view || reprobe || fresh) view = await io.probe(fresh || reprobe);
    fresh = false;
    const load = io.macLoad();
    const step: Step = decide(ask, view, h, load, waited, limits);
    if (step.do === 'fail' && step.code === 89 && retry89Left > 0 && !signal?.aborted) {
      // Bounded retry: give the Mac guard another 30 s slice (decide then emits its usual wait step). Same machine rules, no forcing.
      const slice = Math.min(RETRY_89_SLICE_SEC, retry89Left);
      retry89Left -= slice;
      waited = Math.max(0, waited - slice);
      d.err.write(`no runner (exit 89); retrying for up to ${String(retry89Left + slice)} s more\n`);
      fresh = true;
      continue;
    }
    if (step.do === 'fail') {
      code = step.code;
      if (step.reason !== 'final' && step.reason !== 'Mac run finished') d.err.write(`${redact(step.reason)}\n`);
      break;
    }
    if (step.do === 'wait') {
      if (waited === 0 || waited % 300 < step.sec) d.err.write(`waiting ${String(step.sec)} s: ${redact(step.why)} (waited ${String(waited)} s)\n`);
      await io.sleep(step.sec, signal);
      if (signal?.aborted) {
        code = abortCode(view);
        break;
      }
      waited += step.sec;
      fresh = true;
      continue;
    }
    if (step.do === 'mac') {
      h.macAttempts++;
      ranOn = `Mac (fallback: ${redact(step.reason)}, ${ranOnTail(headOf(cwd))})`;
      info.machine = 'mac';
      code = await io.local(p, step.reason, load);
      h.last = { where: 'mac', exit: code };
      continue;
    }
    const note: Note = {};
    h.pcAttempts++;
    if (step.attach) h.reattached = true;
    if (step.attach && !lastId) {
      d.err.write('cannot reattach: no job id\n');
      code = 255;
      break;
    }
    const target = step.attach && lastId ? { ...p, attach: lastId } : p;
    let x: number;
    try {
      x = await runPc(target, env, cwd, d, signal, { lane: step.lane, note, ...(macOk ? { lockWaitSec: Math.max(0, limits.pcBusyWaitSec - waited) } : {}) });
    } catch (e) {
      if (!(e instanceof PcError)) throw e;
      d.err.write(`${redact(e.message)}\n`);
      x = e.code;
    }
    info.machine = 'pc';
    info.shaMismatch = note.shaMismatch;
    if (note.id) lastId = note.id;
    info.badSha = warnHead(d, cwd, note.ran, info?.submitHead) || !!note.shaMismatch || unknownSha(note, x);
    info.badRanSha = info.badSha ? note.ran : undefined;
    // This attempt's job only: a reattach runs the earlier job (lastId); a submit that never happened must not name a previous attempt's job.
    ranOn = `PC (job ${note.id ?? (step.attach ? lastId : undefined) ?? '?'}, ${note.lane ?? step.lane} lane, ${ranOnTail(note.ran, new Date(), note.shaReason, snapshotHead(d, cwd, note.ran, info?.submitHead))})${note.shaMismatch ? ` [sha mismatch: ${note.shaMismatch}]` : info.badRanSha ? headMismatchTag(note.ran, info?.submitHead ?? headOf(cwd), baseOf(d, cwd, note.ran)) : ''}`;
    io.noteExit(x);
    code = x;
    h.last = { where: 'pc', exit: x, ...(note.stage ? { stage: note.stage } : {}) };
    fresh = true;
  }
  code = shaGate(code, info.badSha);
  d.err.write(`e2e ran on: ${ranOn} -> exit ${String(code)}\n`);
  return code;
}

/** One-line warning when `git status --porcelain` shows tracked changes (untracked `??` and .scratch ignored); else undefined. */
export function dirtyWorktreeNote(statusPorcelain: string): string | undefined {
  const dirty = statusPorcelain.split('\n').some((l) => l.trim() !== '' && !l.startsWith('??') && !l.includes('.scratch/'));
  return dirty ? 'worktree has uncommitted changes: the run tests a snapshot, not HEAD; commit first for proof' : undefined;
}

/** Refusal text when the worktree is dirty, the run is not the full lane and `--allow-dirty` is absent; else undefined. */
export function dirtyRefusal(dirtyNote: string | undefined, p: Pick<Parsed, 'full' | 'lane' | 'allowDirty'>): string | undefined {
  if (!dirtyNote || p.allowDirty || p.full || p.lane === 'full') return undefined;
  return 'refusing to queue: the worktree has uncommitted tracked changes, so the run is NOT proof for HEAD; commit first, or pass --allow-dirty to run the snapshot anyway';
}

/** Local hour after which a PC run collides with the 23:00 nightly full e2e. */
export const LATE_SUBMIT_HOUR = 23;
/** Estimated PC minutes for a full or flake lane run (estimate, not measured). */
const FULL_LANE_EST_MIN = 60;

/** One-line warning when a full or flake submit at `now` is estimated to run past 23:00 local; the short lane never warns. */
export function lateSubmitWarning(lane: string, kind: string, now: Date, estMin: number = FULL_LANE_EST_MIN): string | undefined {
  if (lane !== 'full' && kind !== 'flake') return undefined;
  const mins = now.getHours() * 60 + now.getMinutes();
  const limit = LATE_SUBMIT_HOUR * 60;
  if (mins >= limit || mins + estMin <= limit) return undefined;
  return `warning: a ${lane} lane submit at ${now.toTimeString().slice(0, 5)} (estimate ${String(estMin)} min) may run past ${String(LATE_SUBMIT_HOUR)}:00 and collide with the nightly full e2e`;
}

export async function main(argv: readonly string[], env: Env = process.env, cwd = process.cwd()): Promise<number> {
  // Before everything else: `--help` once reached Playwright and submitted a full run.
  if (wantsHelp(argv)) {
    process.stdout.write(USAGE);
    return 0;
  }
  try {
    const p = parseArgs(argv);
    const unknown = unknownFlags(p.kind, p.rest);
    if (unknown.length) throw new LineFilterError(`unknown flag ${unknown.join(' ')}: nothing submitted, see --help (exit ${String(LINE_FILTER_EXIT)})`);
    const gone = missingLineSpecs(p.rest, cwd);
    if (gone.length) throw new LineFilterError(`spec file not found for ${gone.join(' ')} (a :LINE suffix needs an existing spec file; exit ${String(LINE_FILTER_EXIT)})`);
    const jobEnv = callerJobEnv(env);
    if (Object.keys(jobEnv).length > 0) p.jobEnv = jobEnv;
    if (p.fresh && !p.rest.includes('--list')) process.stderr.write('e2e fresh: yes (reuse disabled)\n');
    const alias = remoteAlias(env, cwd);
    const r = route(p, env, alias);
    if (r.where === 'refuse') throw new UsageError(r.why);
    if (r.where === 'local') {
      if (alias && (p.mode === 'local' || env['TTE_E2E_LOCAL'] === '1' || ciSet(env))) noteLocal(cwd);
      const code = await runLocal(p, env);
      if (alias && ciSet(env) && !p.rest.includes('--list')) process.stderr.write(`e2e ran on: Mac (CI) -> exit ${String(code)}\n`);
      if (!p.rest.includes('--list')) writeE2eResult(cwd, code, { machine: 'mac', lane: 'local' });
      return code;
    }
    const remote = defaultRemote(alias as string, env);
    const d: Deps = { remote, plan: (c, id, o) => planSource(c, id, o), render: (spec) => renderJob(spec, { concurrent: !lanesSerial(process.env, cwd) }), count: realCount, out: process.stdout, err: process.stderr };
    if (queueEnabled(env) || env['TTE_E2E_VIA_QUEUE'] === 'short' || p.attach?.startsWith('raw-') || p.cancel?.startsWith('raw-')) d.queue = queueClient(remote, { ...env }, cwd, process.stderr);
    const ctl = new AbortController();
    if (!p.detach) {
      for (const s of ['SIGINT', 'SIGTERM'] as const) {
        process.on(s, () => {
          // Say who stopped the run: otherwise the aborted ssh below reads as a network drop.
          if (!ctl.signal.aborted) process.stderr.write(`router received ${s} (stopped from outside, not an ssh failure)${p.attach?.startsWith('raw-') ? '' : '; cancelling the PC job'}\n`);
          ctl.abort();
        });
      }
    }
    if (p.attach !== undefined || p.cancel !== undefined || p.jobs || p.status) return await runPc(p, env, cwd, d, ctl.signal);
    const dirty = dirtyWorktreeNote(spawnSync('git', ['status', '--porcelain'], { cwd, encoding: 'utf8' }).stdout ?? '');
    const dirtyStop = dirtyRefusal(dirty, p);
    if (dirty) process.stderr.write(`NOT proof for HEAD: ${dirty}\n`);
    if (dirtyStop) throw new UsageError(dirtyStop);
    const file = cacheFile(cwd);
    const flag = flagVerdict(flagFileFor(file), Date.now(), keyOf(alias as string));
    if (flag) {
      process.stderr.write(`${flag.line}\n`);
      writeE2eResult(cwd, flag.code, { machine: 'pc', lane: p.lane ?? 'short' });
      return flag.code;
    }
    const ttl = num(env['TTE_PC_PROBE_TTL_SEC'], 60);
    const io: Io = {
      probe: async (fresh) => {
        const hit = fresh ? undefined : readCache(file, Date.now(), ttl, keyOf(alias as string));
        if (hit) return hit;
        const pr = await realProbe(remote);
        writeCache(file, pr);
        return pr;
      },
      noteExit: (c) => {
        noteExit(file, c, Date.now());
      },
      macLoad: () => loadavg()[0],
      sleep: (sec, sg) =>
        new Promise((res) => {
          if (sg?.aborted) return res();
          const t = setTimeout(res, sec * 1000);
          sg?.addEventListener('abort', () => {
            clearTimeout(t);
            res();
          }, { once: true });
        }),
      local: (pp, reason, load) => runLocal(pp, env, reason, load),
    };
    const ro = retryOpts(env, (sec) => io.sleep(sec, ctl.signal), (l) => process.stderr.write(`${l}\n`));
    const t0 = Date.now();
    const rc = await retryOn89(() => runRouted(p, env, cwd, d, io, ctl.signal), p.detach ? { ...ro, retries: 0 } : ro);
    if (!p.detach) printFailureSummary(rc, env, cwd, t0, process.stderr, () => diedBeforeReport({ exit: rc, logText: '', freeRamMb: freemem() / 1048576, scrub: redact }));
    return rc;
  } catch (e) {
    process.stderr.write(`${redact((e as Error).message)}\n`);
    const ec = e instanceof PcError ? e.code : e instanceof LineFilterError ? LINE_FILTER_EXIT : 2;
    writeE2eResult(cwd, ec, { machine: 'pc', lane: 'short' });
    return ec;
  }
}

if (process.argv[1]?.endsWith('e2e-route.ts')) {
  // Register for the stop hook (a waiting builder counts as running); removed on every exit path.
  const unregister = wantsHelp(process.argv.slice(2)) ? () => undefined : registerBgjob(process.cwd(), process.pid, process.env);
  process.on('exit', unregister);
  void main(process.argv.slice(2)).then((c) => process.exit(c), (e: unknown) => {
    process.stderr.write(`${redact((e as Error).message)}\n`);
    process.exit(2);
  });
}

/** The PC (remote) path of the e2e router: job spec, upload, follow, report, queue path, admin commands; split out of e2e-route.ts. */
import { randomBytes } from 'node:crypto';
import { statfsSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { basename, join, resolve } from 'node:path';
import { LANES, summarizeHealth, type JobSpec, type LaneName } from './pc-job';
import * as pc from './pc-remote';
import { PcError, type JobStatus, type Remote } from './pc-remote';
import { redact } from './redact';
import { writeNamedShots } from './e2e-shot-names';
import { dropStaleShots, type SourcePlan } from './pc-snapshot';
import { specScratchDirs } from './e2e-route-fetch-dirs';
import { priorityFor } from './pc-priority';
import { redSpecs } from './pc-priority-red';
import { CtlError, userToken, type QueueClient } from '../gpu-queue/client';
import { UsageError, type Env, type Parsed } from './e2e-route-args';
import { ranShaOf, shaLine, shaMismatch, shaReasonOf } from './e2e-run-sha';
import { dropFlags, kindArgs, pickLane, type Counter } from './e2e-route-lanes';
import { SSH_RETRIES, SSH_RETRY_DELAY_MS } from './ssh-retry';

const GIB = 1073741824;
/** Free-disk floors for the result fetch: under TRIM traces (*.zip) stay on the PC; under SKIP nothing is fetched. */
export const FETCH_TRIM_BELOW = 3 * GIB;
export const FETCH_SKIP_BELOW = 300 * 1048576;
export type FetchPlan = { skip: true } | { skip: false; capMb: number | undefined };
export const fetchPlan = (freeBytes: number | undefined): FetchPlan =>
  freeBytes === undefined || freeBytes >= FETCH_TRIM_BELOW ? { skip: false, capMb: undefined } : freeBytes < FETCH_SKIP_BELOW ? { skip: true } : { skip: false, capMb: 0 };
const freeBytesOf = (dir: string): number | undefined => {
  try {
    const s = statfsSync(dir);
    return s.bavail * s.bsize;
  } catch {
    return undefined;
  }
};

const FLAKE_SUMMARY = '.scratch/pc-flake-summary.json';
/** Where specs write screenshots on the PC when the caller set SHOT_DIR; fetched into out/fetch and copied to the local SHOT_DIR. */
export const PC_SHOT_DIR = '.scratch/pc-shots';
/** Per-job shot dir on the PC: PC_SHOT_DIR accumulates across runs, so each job writes and fetches only its own subdir. */
export const pcShotDir = (id: string): string => `${PC_SHOT_DIR}/${id}`;

const TROUBLE = /EXITED|unresponsive|gave up|port in use|parent gone/;
/** The preview-server log lines (tools/ci/e2e-server.ts) from this run that say the server itself had trouble: at most 10. */
export function serverTrouble(logText: string, sinceIso: string): string[] {
  return logText
    .split('\n')
    .filter((l) => /^\d{4}-\d\d-\d\dT/.test(l) && l.slice(0, 24) >= sinceIso && TROUBLE.test(l))
    .slice(0, 10);
}

/** After a failed run: print the preview server's trouble lines, if any (redacted). `file` may not exist. */
export function printServerTrouble(file: string, sinceIso: string, write: (s: string) => unknown): void {
  if (!existsSync(file)) return;
  const lines = serverTrouble(readFileSync(file, 'utf8'), sinceIso);
  if (lines.length > 0) write(redact(`preview server trouble during this run:\n${lines.map((l) => `  ${l}`).join('\n')}\n`));
}

export interface Summary {
  passed: number;
  failed: number;
  flaky: number;
  skipped: number;
  durationMs: number;
  failures: { file: string; line: number; title: string; error: string }[];
}
type Json = Record<string, unknown>;
// eslint-disable-next-line no-control-regex
const ANSI = /\u001b\[[0-9;]*m/g;
/** Summarise a Playwright JSON report. */
export function summarize(report: unknown): Summary {
  const r = (report ?? {}) as Json;
  const st = (r['stats'] ?? {}) as Record<string, number>;
  const out: Summary = { passed: st['expected'] ?? 0, failed: st['unexpected'] ?? 0, flaky: st['flaky'] ?? 0, skipped: st['skipped'] ?? 0, durationMs: Math.round(st['duration'] ?? 0), failures: [] };
  const walk = (suite: Json): void => {
    for (const spec of (suite['specs'] as Json[] | undefined) ?? []) {
      if (spec['ok'] !== false) continue;
      const tests = (spec['tests'] as Json[] | undefined) ?? [];
      const results = tests.flatMap((t) => (t['results'] as Json[] | undefined) ?? []);
      const bad = [...results].reverse().find((x) => x['error'] !== undefined) as Json | undefined;
      const msg = String(((bad?.['error'] ?? {}) as Json)['message'] ?? 'failed').replace(ANSI, '');
      const first = msg.split('\n').find((l) => l.trim() !== '') ?? 'failed';
      out.failures.push({ file: String(spec['file'] ?? '?'), line: Number(spec['line'] ?? 0), title: String(spec['title'] ?? '?'), error: first.trim() });
    }
    for (const s of (suite['suites'] as Json[] | undefined) ?? []) walk(s);
  };
  for (const s of (r['suites'] as Json[] | undefined) ?? []) walk(s);
  return out;
}
const dur = (ms: number): string => {
  const s = Math.round(ms / 1000);
  return s >= 60 ? `${String(Math.floor(s / 60))}m${String(s % 60).padStart(2, '0')}s` : `${String(s)}s`;
};

export interface Deps {
  remote: Remote;
  plan: (cwd: string, id: string, o: { include: string[]; outDir: string }) => SourcePlan;
  render: (spec: JobSpec) => { jobSh: string; startSh: string };
  count: Counter;
  out: { write(c: string | Buffer): unknown };
  err: { write(c: string | Buffer): unknown };
  follow?: pc.FollowOpts;
  /** Queue client for the queue path (default for the full lane, opt out with TTE_E2E_VIA_QUEUE=0; the short lane with TTE_E2E_VIA_QUEUE=short); main builds it lazily (the real queueClient provides `ahead`). */
  queue?: QueueClient & {
    /** Optional: jobs queued before ours in its lane (0 = ours is next or running). Without it the short lane never falls back. */
    ahead?(rawId: string): Promise<number>;
  };
  /** Direct-path result fetch (default pc.fetchResults); tests inject a failing one. */
  fetchResults?: typeof pc.fetchResults;
  /** Fetch retry on ssh 255 (attempts counts retries; default 3 retries, 2000 ms apart); tests inject a no-wait sleep. */
  fetchRetry?: { retries?: number; delayMs?: number; sleep?: (ms: number) => Promise<void> };
  /** Git tree of a commit (default: `git rev-parse <sha>^{tree}` from the job dir); undefined when unknown. Tests inject one. */
  treeOf?: (sha: string, cwd: string) => string | undefined;
  /** Job dir cap in MB for the queue path (default 1024, the server's RAW_CAP). */
  rawCapMb?: number;
}
export const defaultRemote = (alias: string, env: Env): Remote => ({ alias, distro: env['TTE_REMOTE_DISTRO'] || 'Ubuntu', ssh: env['TTE_SSH'] || 'ssh' });
export const newId = (lane: LaneName, now = new Date()): string =>
  `${now.toISOString().replace(/\.\d+Z$/, '').replace(/[-:]/g, '').replace('T', '-')}-${lane}-${randomBytes(3).toString('hex')}`;

/** Job spec for a kind; flake summaries and --pc-fetch paths come back through out/fetch. */
export function buildSpec(p: Parsed, id: string, lane: LaneName, source: SourcePlan, shots = false, shotTag = ''): JobSpec {
  const base = kindArgs(p);
  const flake = p.kind === 'flake';
  const args = flake ? [...dropFlags(base, ['--summary-json']), '--summary-json', FLAKE_SUMMARY] : base;
  const spec: JobSpec = {
    id,
    lane,
    ...(source.tree ? { tree: source.tree } : {}),
    source: { sha: source.sha, ...(source.ref ? { ref: source.ref } : {}), ...(source.sha256 ? { sha256: source.sha256 } : {}) },
    command: flake ? ['corepack', 'pnpm', 'exec', 'tsx', 'tools/ci/e2e-flake.ts', ...args] : ['corepack', 'pnpm', 'exec', 'playwright', 'test', ...args],
    // Short lane: one retry so a browser close on the PC shows as "flaky" (reported, not hidden) instead of red. Flake runs stay at 0.
    env: { ...(lane === 'short' && !flake ? { TTE_E2E_RETRIES: '1' } : {}), ...(shots ? { SHOT_DIR: pcShotDir(id) } : {}), ...(shotTag ? { SHOT_TAG: shotTag } : {}) },
    fetch: [...dropStaleShots(p.fetch), ...(flake ? [FLAKE_SUMMARY] : []), ...(shots ? [pcShotDir(id)] : [])],
    preflight: true,
    direct: !flake,
  };
  if (p.workers !== undefined) spec.workers = p.workers;
  return spec;
}

/** Copy screenshots THIS job saved (fetched under fetch/<PC_SHOT_DIR>/<job id>; the job dir's name is the id) into the caller's SHOT_DIR, relative to the worktree. Returns the count. */
export function copyShots(dir: string, env: Env): number {
  const want = env['SHOT_DIR']?.trim();
  const src = join(dir, 'fetch', pcShotDir(basename(dir)));
  if (!want || !existsSync(src)) return 0;
  const dest = resolve(resolve(dir, '..', '..', '..'), want);
  mkdirSync(dest, { recursive: true });
  let n = 0;
  for (const f of readdirSync(src)) {
    if (!statSync(join(src, f)).isFile()) continue;
    copyFileSync(join(src, f), join(dest, f));
    n++;
  }
  return n;
}

function gitTreeOf(sha: string, cwd: string): string | undefined {
  try {
    return execFileSync('git', ['rev-parse', `${sha}^{tree}`], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return undefined;
  }
}

function report(id: string, sha: string | undefined, lane: LaneName, workers: number, st: JobStatus, dir: string, d: Deps, env: Env, note: Note): void {
  const jsonPath = join(dir, 'results.json');
  const w = (s: string): unknown => d.out.write(redact(s));
  const ran = ranShaOf(dir);
  // Attach without a submit record: the requested sha is unknown, so nothing can mismatch; a job with no sha still reports noSha (exit 99).
  const req = sha ?? ran ?? 'unknown';
  sha = req;
  note.ran = ran;
  const reason = ran ? undefined : shaReasonOf(dir);
  note.shaReason = reason;
  note.noSha = !ran;
  // A deduped/reused job (jobKey hashes the tree) ran another snapshot commit of the same tree: that is not a mismatch.
  const sameTree = !!ran && shaMismatch(sha, ran) && !!note.tree && (d.treeOf ?? gitTreeOf)(ran, dir) === note.tree;
  w(sameTree && ran ? `e2e sha: requested ${sha.slice(0, 7)}, ran ${ran.slice(0, 7)} (same tree, reused job)\n` : shaLine(sha, ran, reason));
  if (ran && !sameTree && shaMismatch(sha, ran)) {
    note.shaMismatch = `requested ${sha.slice(0, 7)}, ran ${ran.slice(0, 7)}`;
    d.err.write(`WARNING: sha mismatch, PC job ${id} ran ${ran.slice(0, 7)} but ${sha.slice(0, 7)} was requested\n`);
  }
  if (existsSync(jsonPath)) {
    const sum = summarize(JSON.parse(readFileSync(jsonPath, 'utf8')) as unknown);
    const q = st.queueSec === undefined ? '' : ` (queue ${String(st.queueSec)}s)`;
    w(`PC e2e ${id} ${sha.slice(0, 7)} ${lane} x${String(workers)}: ${String(sum.passed)} passed, ${String(sum.failed)} failed, ${String(sum.skipped)} skipped${sum.flaky ? `, ${String(sum.flaky)} flaky` : ''}, ${dur(sum.durationMs)}${q}\n`);
    for (const f of sum.failures) w(`  ${f.file}:${String(f.line)} ${f.title}: ${f.error}\n`);
    const to = env['PLAYWRIGHT_JSON_OUTPUT_FILE'];
    if (to) {
      mkdirSync(resolve(to, '..'), { recursive: true });
      copyFileSync(jsonPath, to);
    }
  } else w(`PC e2e ${id} ${sha.slice(0, 7)} ${lane} x${String(workers)}: no results.json (state ${st.state}, rc ${String(st.rc)})\n`);
  const shots = copyShots(dir, env);
  if (shots > 0) w(`shots: ${String(shots)} copied from job ${id} to ${env['SHOT_DIR'] ?? ''}\n`);
  else if (env['SHOT_DIR']?.trim()) w(`WARN: SHOT_DIR is set but job ${id} saved no screenshots (shots: 0 copied from job ${id})\n`);
  const named = writeNamedShots(dir);
  if (named.length > 0) w(`named screenshots: ${String(named.length)} in .scratch/remote-e2e/${id}/shots-named/\n`);
  const rp = join(dir, 'report.md');
  if (existsSync(rp)) w(`${readFileSync(rp, 'utf8').split('\n')[0] ?? ''}\nreport: .scratch/remote-e2e/${id}/report.md\n`);
  const hp = join(dir, 'health.csv');
  const hs = existsSync(hp) ? summarizeHealth(readFileSync(hp, 'utf8')) : null;
  if (hs) w(`${hs}\n`);
  w(`results: .scratch/remote-e2e/${id}/ (report/, results.json, test-results/, output.log, health.csv, e2e-server.log)\n`);
  if (st.rc !== 0) printServerTrouble(join(dir, 'e2e-server.log'), '', (x) => d.err.write(x));
}

/** Run one job on the PC end to end; returns the process exit code. `signal` aborts (and cancels the job). */
export interface Note {
  id?: string;
  lane?: LaneName;
  stage?: 'upload' | 'fetch' | 'memory';
  /** Git tree of the requested source; a reused job that ran the same tree under another sha is not a mismatch. */
  tree?: string;
  /** Set when the job ran a different sha than requested: `requested X, ran Y`. */
  shaMismatch?: string;
  /** Why the job recorded no sha (set only when `ran` is undefined). */
  shaReason?: string | undefined;
  /** A finished job's results were reported and carried no sha (green with this set is exit 99). */
  noSha?: boolean | undefined;
  /** The sha the job recorded as run (undefined when none). */
  ran?: string | undefined;
}
export interface RemoteOpts {
  /** Lane chosen by the router (default: pickLane). */
  lane?: LaneName;
  /** Seconds to wait for the lane lock before exit 95 (default: the lane's own wait). */
  lockWaitSec?: number;
  /** Filled in: what happened, for the router's decision. */
  note?: Note;
}
/** True for a fetch that died on the ssh transport (exit 255), e.g. a dropped connection after the tests passed. */
const isSsh255 = (e: unknown): boolean => /\(ssh 255\b/.test((e as Error).message) || (e as { code?: unknown }).code === 255;

/** Run a result fetch; on ssh 255 retry a few times with a short delay before giving up (other errors throw at once). */
async function fetchWithRetry(d: Deps, fetch: () => Promise<void>): Promise<void> {
  const { retries = SSH_RETRIES, delayMs = SSH_RETRY_DELAY_MS, sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)) } = d.fetchRetry ?? {};
  for (let n = 0; ; n++) {
    try {
      return await fetch();
    } catch (e) {
      if (n >= retries || !isSsh255(e)) throw e;
      d.err.write(`fetch failed with ssh 255; retry ${n + 1}/${retries}\n`);
      await sleep(delayMs);
    }
  }
}

const refuseInteractive = (p: Parsed): void => {
  for (const bad of ['--headed', '--ui', '--debug']) if (p.rest.includes(bad)) throw new UsageError(`${bad} is not possible on the PC (headless only)`);
};

/** Build the job dir (snapshot, spec, scripts, meta.json) shared by the direct and the queue path. */
function prepareJob(p: Parsed, cwd: string, d: Deps, lane: LaneName, id: string, lockWaitSec?: number, shots = false, shotTag = ''): { dir: string; jobDir: string; source: SourcePlan; workers: number } {
  const dir = resolve(cwd, '.scratch', 'remote-e2e', id);
  const jobDir = join(dir, 'job');
  mkdirSync(jobDir, { recursive: true });
  let source: SourcePlan;
  try {
    source = d.plan(cwd, id, { include: p.include, outDir: jobDir });
  } catch (e) {
    throw new UsageError(`snapshot failed: ${(e as Error).message}`);
  }
  const spec = buildSpec({ ...p, fetch: [...p.fetch, ...specScratchDirs(p.rest, cwd)] }, id, lane, source, shots, shotTag);
  if (lockWaitSec !== undefined) spec.waitSec = lockWaitSec;
  const workers = p.workers ?? LANES[lane].workers;
  const { jobSh, startSh } = d.render(spec);
  writeFileSync(join(jobDir, 'job.sh'), jobSh, { mode: 0o755 });
  writeFileSync(join(jobDir, 'start.sh'), startSh, { mode: 0o755 });
  writeFileSync(join(jobDir, 'meta.json'), `${JSON.stringify({ id, lane, sha: source.sha, bytes: source.bytes, kind: p.kind })}\n`);
  return { dir, jobDir, source, workers };
}

export async function runRemote(p: Parsed, env: Env, cwd: string, d: Deps, signal?: AbortSignal, o: RemoteOpts = {}): Promise<number> {
  refuseInteractive(p);
  if (!(await pc.ping(d.remote))) throw new PcError('PC unreachable (ssh failed)', pc.EXIT.unreachable);
  const lane = o.lane ?? pickLane(p, d.count);
  const id = newId(lane);
  const note = o.note ?? {};
  note.id = id;
  note.lane = lane;
  const { dir, jobDir, source, workers } = prepareJob(p, cwd, d, lane, id, o.lockWaitSec, !!env['SHOT_DIR']?.trim(), env['SHOT_TAG']);
  if (source.tree) note.tree = source.tree;
  note.stage = 'upload';
  const sub = await pc.submit(d.remote, id, jobDir);
  delete note.stage;
  rmSync(jobDir, { recursive: true, force: true });
  d.err.write(`PC job ${id} (${lane}, ${source.ref ? 'snapshot' : 'sha'} ${source.sha.slice(0, 7)}${sub.detached ? '' : ', foreground'})\n`);
  if (p.detach) {
    d.out.write(`detached: pnpm e2e:remote -- --pc-attach ${id} | --pc-cancel ${id}\n`);
    return 0;
  }
  return await followAndReport(d, id, source.sha, lane, workers, dir, env, signal, sub.detached, note);
}

async function followAndReport(d: Deps, id: string, sha: string | undefined, lane: LaneName, workers: number, dir: string, env: Env, signal: AbortSignal | undefined, detached?: boolean, note: Note = {}): Promise<number> {
  const out = { write: (c: Buffer | string): unknown => d.out.write(redact(c.toString())) };
  const err = { write: (c: Buffer | string): unknown => d.err.write(redact(c.toString())) };
  const st = await pc.follow(d.remote, id, out, { err, ...(detached === undefined ? {} : { detached }), ...(signal ? { signal } : {}), ...d.follow });
  if (signal?.aborted) {
    await pc.cancel(d.remote, id).catch(() => false);
    d.err.write(`cancelled PC job ${id}\n`);
    return 130;
  }
  let code = pc.exitCodeOf(st);
  if (st.state !== 'lost' && code === 93) note.stage = 'memory';
  if (st.state !== 'unreachable') {
    mkdirSync(dir, { recursive: true });
    const fp = fetchPlan(freeBytesOf(dir));
    try {
      if (fp.skip) d.err.write(`Mac disk under 300 MB free: results left on the PC (job ${id}); free space, then pnpm e2e:remote -- --pc-attach ${id}\n`);
      else {
        if (fp.capMb === 0) d.err.write('Mac disk under 3 GB free: fetching without traces (*.zip)\n');
        const fetchFn = d.fetchResults ?? pc.fetchResults;
        await fetchWithRetry(d, () => (fp.capMb === undefined ? fetchFn(d.remote, id, dir) : fetchFn(d.remote, id, dir, fp.capMb)));
      }
    } catch (e) {
      d.err.write(`${redact((e as Error).message)}\n`);
      if (code === 0) {
        code = pc.EXIT.upload;
        note.stage = 'fetch';
      }
    }
    report(id, sha, lane, workers, st, dir, d, env, note);
  }
  return code;
}

/** Queue opt-out: TTE_E2E_VIA_QUEUE=0 keeps the direct lock path (the fallback). */
export const queueEnabled = (env: Env): boolean => env['TTE_E2E_VIA_QUEUE'] !== '0';
/** Default queue path: full lane unless TTE_E2E_VIA_QUEUE=0 or =short (owner flip 2026-11-28); the short lane too unless =0 or =1 (pc-load-t5: identical short runs dedupe by key). */
export const viaQueue = (env: Env, lane: LaneName): boolean =>
  lane === 'full' ? queueEnabled(env) && env['TTE_E2E_VIA_QUEUE'] !== 'short' : queueEnabled(env) && env['TTE_E2E_VIA_QUEUE'] !== '1';

/** The short lane's server lacks the queue caps (raw-e2e, raw-dedupe); nothing was submitted, the caller uses the direct path. */
export class QueueUnavailable extends Error {}

/** The short lane's queue was still busy after the wait limit; our own job was cancelled and the caller may fall back. */
export class QueueBusy extends Error {
  constructor(readonly rawId: string, readonly waitedSec: number) {
    super(`queue busy: cancelled ${rawId} after ${String(waitedSec)} s`);
  }
}
export interface QueuedOpts {
  lane?: 'short' | 'full';
  /** Short lane only: give up (cancel our job, throw QueueBusy) when jobs are still ahead after this many seconds. */
  maxWaitSec?: number;
  pollSec?: number;
  sleep?: (sec: number) => Promise<void>;
}

const dirBytes = (dir: string): number =>
  readdirSync(dir, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? dirBytes(join(dir, e.name)) : statSync(join(dir, e.name)).size), 0);

/**
 * Full run through the PC job server's cpu-full queue (WP-Q3a). Every non-zero code is final: no Mac run, no resubmit.
 * `note.id` is set once a job was submitted.
 */
export async function runQueued(p: Parsed, env: Env, cwd: string, d: Deps, note: Note = {}, signal?: AbortSignal, o: QueuedOpts = {}): Promise<number> {
  const q = d.queue;
  if (!q) throw new UsageError('queue client missing');
  refuseInteractive(p);
  if (!userToken(env)) throw new PcError('no job-server token: run pnpm gpu:setup or set TTE_JOBS_TOKEN', 97);
  if (!(await q.caps())) {
    if (o.lane === 'short') throw new QueueUnavailable('job server lacks raw-e2e');
    throw new PcError('PC unreachable or job server too old (no raw-e2e): run pnpm gpu:setup', pc.EXIT.unreachable);
  }
  // Short lane: without raw-dedupe the queue gives nothing over the direct path, which stays the fallback.
  if (o.lane === 'short' && q.hasCap && !(await q.hasCap('raw-dedupe'))) throw new QueueUnavailable('job server lacks raw-dedupe');
  const lane: LaneName = o.lane ?? 'full';
  const rawLane = lane === 'short' ? 'cpu-short' : 'cpu-full';
  const id = newId(lane);
  note.lane = lane;
  const { dir, jobDir, source, workers } = prepareJob(p, cwd, d, lane, id, undefined, !!env['SHOT_DIR']?.trim(), env['SHOT_TAG']);
  if (source.tree) note.tree = source.tree;
  const mb = dirBytes(jobDir) / 1048576;
  const cap = d.rawCapMb ?? 1024;
  if (mb > cap) throw new UsageError(`job dir is ${mb.toFixed(0)} MB, over the ${String(cap)} MB cap`);
  d.err.write(`PC queue job ${id} (${rawLane}, sha ${source.sha.slice(0, 7)}, ${mb.toFixed(1)} MB)\n`);
  note.stage = 'upload';
  const prio = priorityFor({ args: p.rest, red: redSpecs(cwd), env });
  if (prio === 'high') d.err.write('retry of a recorded red: high priority in the PC queue\n');
  const rawId = await q.submitRaw(rawLane, id, jobDir, prio, p.kind === 'flake', {
    kind: p.kind === 'flake' ? 'flake' : lane === 'short' ? 'e2e-short' : 'e2e-full',
    ...(p.detach ? { detach: true } : {}),
  });
  delete note.stage;
  note.id = rawId;
  rmSync(jobDir, { recursive: true, force: true });
  d.err.write(`queued ${rawId} in ${rawLane}\n`);
  if (p.detach) {
    d.out.write(`detached: pnpm e2e:remote -- --pc-attach ${rawId} | --pc-cancel ${rawId}\n`);
    return 0;
  }
  if (o.maxWaitSec !== undefined && q.ahead) await waitTurn(d, q.ahead.bind(q), rawId, o, signal);
  return await followQueued(d, q, rawId, id, source.sha, lane, workers, dir, env, note, signal);
}

/** Poll until nothing is ahead of our job; past maxWaitSec cancel only our own job and throw QueueBusy. */
async function waitTurn(d: Deps, ahead: (rawId: string) => Promise<number>, rawId: string, o: QueuedOpts, signal?: AbortSignal): Promise<void> {
  const q = d.queue as QueueClient;
  const poll = o.pollSec ?? 30;
  const sleep = o.sleep ?? ((s: number) => new Promise<void>((r) => setTimeout(r, s * 1000)));
  let waited = 0;
  for (;;) {
    const n = await ahead(rawId).catch(() => 0);
    if (n <= 0 || signal?.aborted) return;
    if (waited >= (o.maxWaitSec ?? 0)) {
      await q.cancelRaw(rawId).catch((e: unknown) => d.err.write(`${redact((e as Error).message)}\ncancel failed: pnpm e2e:remote -- --pc-cancel ${rawId}\n`));
      d.err.write(`cancelled queued PC job ${rawId} (${String(n)} ahead after ${String(waited)} s)\n`);
      throw new QueueBusy(rawId, waited);
    }
    const step = Math.min(poll, (o.maxWaitSec ?? 0) - waited);
    await sleep(step);
    waited += step;
  }
}

/** Wait for a raw job, fetch its out/ and print the report. An abort cancels the job once and gives 130. */
async function followQueued(d: Deps, q: QueueClient, rawId: string, id: string, sha: string | undefined, lane: LaneName, workers: number, dir: string, env: Env, note: Note, signal?: AbortSignal): Promise<number> {
  let code: number;
  try {
    const wait = q.waitRaw(rawId);
    if (signal) {
      const aborted = new Promise<'abort'>((res) => {
        if (signal.aborted) res('abort');
        else signal.addEventListener('abort', () => res('abort'), { once: true });
      });
      wait.catch(() => undefined);
      if ((await Promise.race([wait, aborted])) === 'abort') return await cancelQueued(d, q, rawId);
      code = await wait;
    } else code = await wait;
  } catch (e) {
    d.err.write(`${redact((e as Error).message)}\n`);
    return e instanceof CtlError ? e.code : pc.EXIT.unreachable;
  }
  mkdirSync(dir, { recursive: true });
  try {
    await fetchWithRetry(d, () => q.fetchRaw(rawId, dir));
  } catch (e) {
    d.err.write(`${redact((e as Error).message)}\n`);
    if (code === 0) {
      code = pc.EXIT.upload;
      note.stage = 'fetch';
    }
  }
  const statusPath = join(dir, 'status.json');
  const st: JobStatus = existsSync(statusPath) ? pc.parseStatus(readFileSync(statusPath, 'utf8')) : { state: code === 93 ? 'lost' : 'done', rc: code };
  report(id, sha, lane, workers, st, dir, d, env, note);
  return code;
}

async function cancelQueued(d: Deps, q: QueueClient, rawId: string): Promise<number> {
  try {
    await q.cancelRaw(rawId);
    d.err.write(`cancelled PC job ${rawId}\n`);
  } catch (e) {
    d.err.write(`${redact((e as Error).message)}\ncancel failed: pnpm e2e:remote -- --pc-cancel ${rawId}\n`);
  }
  return 130;
}

/** The sha this job was submitted for (local submit record meta.json written by buildJobDir); undefined when this clone has no record. */
function submittedShaOf(dir: string): string | undefined {
  try {
    const s = (JSON.parse(readFileSync(join(dir, 'job', 'meta.json'), 'utf8')) as { sha?: unknown }).sha;
    return typeof s === 'string' && /^[0-9a-f]{7,40}$/.test(s) ? s : undefined;
  } catch {
    return undefined;
  }
}

/** Router entry; returns the exit code. */
export async function runPc(p: Parsed, env: Env, cwd: string, d: Deps, signal?: AbortSignal, o: RemoteOpts = {}): Promise<number> {
  if (p.status) d.out.write(redact(`${await pc.status(d.remote)}`));
  else if (p.jobs) for (const j of await pc.jobs(d.remote)) d.out.write(redact(`${j.id}\t${j.state}\t${String(j.rc ?? '')}\n`));
  else if (p.cancel?.startsWith('raw-')) {
    if (!d.queue) throw new UsageError('queue client missing');
    const ok = await d.queue.cancelRaw(p.cancel).then(() => true, () => false);
    d.out.write(`${ok ? 'cancelled' : 'cancel failed'} ${p.cancel}\n`);
    return ok ? 0 : 1;
  } else if (p.cancel) d.out.write(`${(await pc.cancel(d.remote, p.cancel)) ? 'cancelled' : 'cancel failed'} ${p.cancel}\n`);
  else if (p.attach?.startsWith('raw-')) {
    if (!d.queue) throw new UsageError('queue client missing');
    const id = p.attach.slice(4);
    const lane = (/^\d{8}-\d{6}-(short|full|unit)-/.exec(id)?.[1] ?? 'full') as LaneName;
    return await followQueued(d, d.queue, p.attach, id, submittedShaOf(resolve(cwd, '.scratch', 'remote-e2e', id)), lane, LANES[lane].workers, resolve(cwd, '.scratch', 'remote-e2e', id), env, o.note ?? {}, signal);
  } else if (p.attach) {
    const id = p.attach;
    const lane = (/^\d{8}-\d{6}-(short|full|unit)-/.exec(id)?.[1] ?? 'full') as LaneName;
    return await followAndReport(d, id, submittedShaOf(resolve(cwd, '.scratch', 'remote-e2e', id)), lane, LANES[lane].workers, resolve(cwd, '.scratch', 'remote-e2e', id), env, signal, undefined, o.note);
  } else return await runRemote(p, env, cwd, d, signal, o);
  return 0;
}

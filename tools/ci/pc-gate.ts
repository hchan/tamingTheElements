/**
 * PC periodic gate, IO shell (always-5 S11). Pure decisions live in pc-gate-logic.ts.
 *   tick            collect a finished job, cancel a stale one, then submit `gate:commit` on local main when due;
 *                   also an hourly `gate:fast` (hourlyDecide: at most one per 55 min), recorded in status.hourly
 *   status          print the recorded status (always exit 0)
 *   submit --force  submit now, ignoring the window and the "sha already tested" rule (a pending job is never doubled)
 * Opt-in: `.claude/pc-gate.on` (gitignored). Without it tick/submit do nothing and say so.
 * The job is the unit lane (pc-job.ts kind gate) on the queue lane `cpu-short`. The Mac only pulls: no Mac fallback,
 * and only this gate's own job id is ever cancelled. Status: `<git common dir>/tte-gate/pc-gate-status.json` (+ history jsonl).
 * Exit: 0 normally (skips and not-runs are not failures), 2 usage. Every printed line goes through redact().
 * launchd template: tools/ci/launchd/dev.tte.pc-gate.plist.tmpl (StartInterval 300, not installed by this file).
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { loadavg } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { queueClient, userToken, CtlError, type AheadClient } from '../gpu-queue/client';
import { acquireLock, makeOwner, releaseLock } from './gate-locks';
import { defaultRemote, newId } from './e2e-route-remote';
import { renderJob, type JobSpec } from './pc-job';
import { freshSubmitHint } from './pc-gate-stale';
import { checkPcDown, realDownDeps } from './gate-pc-down';
import { priorityFor } from './pc-priority';
import { EMPTY_HOURLY, EMPTY_STATUS, decide, analyzeFailure, failureLabel, failureLines, parseSummary, pendingLine, type FailureInfo, hourlyDecide, hourlyFinished, hourlySubmitted, expireStale, isUnreachableError, markUnreachable, probeLine, unreachableLine, finish, needsReportLine, submitted, tickStale, type Decision, type HourlyStatus, type NightlyState, type PcGateStatus } from './pc-gate-logic';
import { hourlyFastBase } from './gate-pure';
import { planSource } from './pc-snapshot';
import { redact, remoteAlias } from './redact';
import { addNotice } from './red-notices';
import { heartbeat, notice, notifyFile } from './pc-gate-notify';

type Env = Readonly<Record<string, string | undefined>>;
/** Exit code recorded for a submit/collect that could not reach the PC (not a verdict). */
export const NOT_RUN_UNREACHABLE = 94;
export const SUMMARY_FETCH = '.git/tte-gate/gate-summary.json';
export const GATE_LOGS_FETCH = '.git/tte-gate/gate-logs';
export const POLL_TIMEOUT_MS = 20_000;
const LOCK = 'pc-gate-tick';

export type StoredStatus = PcGateStatus & {
  rawId: string | null; jobId: string | null; updatedAt: string;
  /** Hourly gate:fast (own job id; never mixed into the gate:commit verdict or freeze). */
  hourly: HourlyStatus; hourlyRawId: string | null; hourlyJobId: string | null;
  /** Parsed failure of the last red job (detail max 10 lines, last 40 log lines, cause, stage, exit code; redacted). */
  failure: FailureInfo | null;
  /** Dedupe key of the last line written to the notification queue, and epoch ms of the last heartbeat line. */
  notifiedKey?: string | null; heartbeatAt?: number | null;
};

/** The queue calls the gate needs; the real one wraps QueueClient, tests pass a fake. */
export interface GateQueue {
  /** False when the PC or its job server is not usable (token missing, unreachable, too old). */
  ready(): Promise<boolean>;
  submit(id: string, jobDir: string, priority?: 'normal' | 'high'): Promise<string>;
  /** Job exit code once final, undefined while still queued or running. Throws when the PC is unreachable. */
  poll(rawId: string): Promise<number | undefined>;
  fetch(rawId: string, dest: string): Promise<void>;
  cancel(rawId: string): Promise<void>;
  /** True when the job is still waiting behind others in its lane (not executing). Absent or throwing: unknown, treated as not queued. */
  queued?(rawId: string): Promise<boolean>;
}

export interface Deps {
  env: Env;
  repo: string;
  /** The shared tte-gate dir. */
  dir: string;
  now: () => Date;
  mainSha: () => string;
  /** Builds the job dir for `sha` under `jobDir` (bundle, job.sh, start.sh, meta.json); `fast` runs gate:fast. */
  prepare: (sha: string, id: string, jobDir: string, fast?: boolean, fastBase?: string) => void;
  /** Also submit the hourly gate:fast from tick (real deps: true). */
  hourly?: boolean;
  queue: GateQueue;
  /** True when `.claude/pc-gate.on` exists. */
  optIn: () => boolean;
  /** Mac load1 (real deps: os.loadavg). Absent in tests that do not care; at or above LOAD_SKIP the tick skips its calls. */
  load1?: () => number;
  /** The shared pc:probe verdict (cache or one probe): a line when the PC is measured down, else undefined. Absent in tests that do not care. */
  pcDown?: () => Promise<string | undefined>;
  newId: () => string;
  out: (s: string) => void;
  /** True when commit `a` is an ancestor of (or equal to) `b`. Absent in tests that do not care: no "already passes" line. */
  isAncestor?: (a: string, b: string) => boolean;
}

export const statusFile = (dir: string): string => join(dir, 'pc-gate-status.json');
export const historyFile = (dir: string): string => join(dir, 'pc-gate-history.jsonl');

export function readStored(dir: string): StoredStatus {
  const blank: StoredStatus = { ...EMPTY_STATUS, rawId: null, jobId: null, updatedAt: '', hourly: EMPTY_HOURLY, hourlyRawId: null, hourlyJobId: null, failure: null };
  try {
    const j = JSON.parse(readFileSync(statusFile(dir), 'utf8')) as Partial<StoredStatus>;
    return { ...blank, ...j, freeze: { ...EMPTY_STATUS.freeze, ...(j.freeze ?? {}) }, hourly: { ...EMPTY_HOURLY, ...(j.hourly ?? {}) }, failed: Array.isArray(j.failed) ? j.failed : [], failure: j.failure ?? null };
  } catch {
    return blank;
  }
}

function writeStored(dir: string, s: StoredStatus): void {
  mkdirSync(dir, { recursive: true });
  const tmp = `${statusFile(dir)}.${String(process.pid)}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(s, null, 2)}\n`);
  renameSync(tmp, statusFile(dir));
  const hp = historyFile(dir);
  const old = existsSync(hp) ? readFileSync(hp, 'utf8').split('\n').filter(Boolean) : [];
  writeFileSync(hp, `${[...old, JSON.stringify(s)].slice(-200).join('\n')}\n`);
}

export function readNightly(dir: string): NightlyState {
  try {
    return (JSON.parse(readFileSync(join(dir, 'nightly-status.json'), 'utf8')) as { state?: unknown }).state === 'pending' ? 'pending' : 'idle';
  } catch {
    return 'idle';
  }
}

/** Failing steps/files from a fetched gate-summary.json; empty when absent or unreadable. */
export function failedFromSummary(text: string): string[] {
  try {
    const s = JSON.parse(text) as { steps?: { name: string; ok: boolean; failingFiles?: string[] }[] };
    const out: string[] = [];
    for (const st of s.steps ?? []) if (!st.ok) out.push(...(st.failingFiles && st.failingFiles.length > 0 ? st.failingFiles : [st.name]));
    return [...new Set(out)];
  } catch {
    return [];
  }
}

/** One-line status; marks STALE when the status sha is not main HEAD (mainSha), so old reds are told from new ones. */
export const describe = (s: StoredStatus, mainSha?: string): string =>
  `pc-gate: ${s.state ?? 'never run'} sha ${(s.sha ?? '-').slice(0, 7)} lastGreen ${(s.lastGreenSha ?? '-').slice(0, 7)}` +
  `${s.failed.length > 0 ? ` failed ${s.failed.slice(0, 5).join(', ')}` : ''}${s.freeze.on ? ` FREEZE (${s.freeze.reason})` : ''}` +
  `${needsReportLine(s) ? ` NOT-RUN x${String(s.notRunStreak)}` : ''}` +
  `${mainSha && s.sha && s.sha !== mainSha ? ` STALE (main is ${mainSha.slice(0, 7)})` : ''}`;

/** Detail block for `status`: the last non-green failure (red, not-run or a retry pending), never after a pass; stage, exit code, cause, parsed lines, then the gpu:log command. */
export function detailLines(s: StoredStatus): string[] {
  if (s.state === 'pass') return [];
  const label = failureLabel(s.failure);
  const pend = pendingLine(s, s.rawId);
  return [...(pend ? [pend] : []), ...(label ? [label] : []), ...failureLines(s.failure)];
}

/** Sha of a later green record (lastGreen, or a passing hourly gate:fast) that contains the failed sha and sits on main; null otherwise. */
export function passesOnMain(s: StoredStatus, head: string | undefined, isAncestor: ((a: string, b: string) => boolean) | undefined): string | null {
  if (!head || !isAncestor || !s.sha || (s.state !== 'red' && s.state !== 'not-run')) return null;
  const sha = s.sha;
  const cands = [s.lastGreenSha, s.hourly.state === 'pass' ? s.hourly.sha : null];
  for (const c of cands) {
    if (!c || c === sha) continue;
    try { if (isAncestor(sha, c) && isAncestor(c, head)) return c; } catch { /* unknown ancestry: no claim */ }
  }
  return null;
}

const errText = (e: unknown): string => redact(e instanceof Error ? e.message : String(e));
const codeOf = (e: unknown): number => (e instanceof CtlError ? e.code : NOT_RUN_UNREACHABLE);

async function collect(d: Deps, s: StoredStatus): Promise<StoredStatus> {
  const rawId = s.rawId;
  if (!rawId) return { ...finish(s, { now: d.now(), sha: s.sha ?? '', rc: NOT_RUN_UNREACHABLE }), hourly: s.hourly, hourlyRawId: s.hourlyRawId, hourlyJobId: s.hourlyJobId, failure: s.failure, rawId: null, jobId: null, updatedAt: d.now().toISOString() };
  let rc: number | undefined;
  try {
    rc = await d.queue.poll(rawId);
  } catch (e) {
    d.out(`pc-gate: PC not reachable, job stays pending (${errText(e)})\n`);
    return s;
  }
  if (rc === undefined) {
    d.out(`pc-gate: ${rawId} still running\n`);
    return s;
  }
  let failed: string[] = [];
  let failure: FailureInfo | null = null;
  let log = '';
  let summary: ReturnType<typeof parseSummary> = null;
  if (rc !== undefined) {
    const dest = join(d.dir, 'pc-gate', s.jobId ?? rawId, 'out');
    try {
      await d.queue.fetch(rawId, dest);
      const f = join(dest, 'fetch', SUMMARY_FETCH);
      if (existsSync(f)) { const t = readFileSync(f, 'utf8'); failed = failedFromSummary(t); summary = parseSummary(t); }
    } catch (e) {
      d.out(`pc-gate: could not fetch results (${errText(e)})\n`);
    }
    // Read the log even when fetch threw: a partial extract may still hold the tail.
    try { const lg = join(dest, 'output.log'); if (existsSync(lg)) log = readFileSync(lg, 'utf8'); } catch { /* unreadable: empty log */ }
    if (rc === 1 && failed.length === 0) failed = ['gate:commit'];
    if (rc !== 0) failure = { ...analyzeFailure(log, rc, failed[0] ?? null, rawId, redact, summary), sha: s.sha };
  }
  const next = finish({ ...s, state: s.state }, { now: d.now(), sha: s.sha ?? '', rc, failed });
  if (next.state === 'red' && s.state !== 'red') {
    try { addNotice(d.dir, { at: d.now(), sha: s.sha ?? '', failed: next.failed, ...(failure ? { detail: failureLines(failure) } : {}), redmain: existsSync(join(d.repo, '.claude', 'red-main.on')) }); } catch { /* a notice must never break collect */ }
  }
  d.out(`pc-gate: ${rawId} finished rc ${String(rc)} -> ${next.state ?? '?'}\n`);
  return { ...next, hourly: s.hourly, hourlyRawId: s.hourlyRawId, hourlyJobId: s.hourlyJobId, rawId: null, jobId: rc === 0 || rc === 1 ? s.jobId : null, failure: rc === 0 ? null : (failure ?? s.failure), updatedAt: d.now().toISOString() };
}

async function submitJob(d: Deps, s: StoredStatus, sha: string): Promise<StoredStatus> {
  const stamp = (n: PcGateStatus, extra: Partial<Pick<StoredStatus, 'rawId' | 'jobId'>> = {}): StoredStatus => ({ ...n, hourly: s.hourly, hourlyRawId: s.hourlyRawId, hourlyJobId: s.hourlyJobId, failure: s.failure, rawId: null, jobId: null, ...extra, updatedAt: d.now().toISOString() });
  const notRun = (why: string, rc: number): StoredStatus => {
    d.out(`pc-gate: not run (${why})\n`);
    return stamp(finish(s, { now: d.now(), sha, rc }));
  };
  if (!(await d.queue.ready())) return notRun('PC or job server not usable', NOT_RUN_UNREACHABLE);
  const id = d.newId();
  const jobDir = join(d.dir, 'pc-gate', id, 'job');
  mkdirSync(jobDir, { recursive: true });
  try {
    d.prepare(sha, id, jobDir);
    const rawId = await d.queue.submit(id, jobDir, priorityFor({ gateWasRed: s.redSince !== null, env: d.env }));
    d.out(`pc-gate: submitted ${rawId} for ${sha.slice(0, 7)}\n`);
    return stamp(submitted(s, sha, d.now()), { rawId, jobId: id });
  } catch (e) {
    return notRun(errText(e), codeOf(e));
  } finally {
    rmSync(jobDir, { recursive: true, force: true });
  }
}

/** Collect, expire or submit the hourly gate:fast. Never throws; the result only touches the hourly fields. */
async function hourlyStep(d: Deps, s: StoredStatus, mainSha: string, nightly: NightlyState): Promise<StoredStatus> {
  const dec = hourlyDecide({ now: d.now(), hourly: s.hourly, inFlight: s.hourlyRawId !== null, mainPending: s.state === 'pending', nightly, optIn: true });
  const stamp = (h: HourlyStatus, rawId: string | null, jobId: string | null): StoredStatus => ({ ...s, hourly: h, hourlyRawId: rawId, hourlyJobId: jobId, updatedAt: d.now().toISOString() });
  if (dec.action === 'skip') return s;
  const raw = s.hourlyRawId;
  if (dec.action === 'cancel-stale') {
    try { if (raw) await d.queue.cancel(raw); } catch (e) { d.out(`pc-gate: hourly cancel failed (${errText(e)})\n`); }
    d.out('pc-gate: hourly gate:fast stale: cancelled, recorded not-run\n');
    return stamp(hourlyFinished(s.hourly, d.now(), NOT_RUN_UNREACHABLE), null, null);
  }
  if (dec.action === 'collect' && raw) {
    let rc: number | undefined;
    try { rc = await d.queue.poll(raw); } catch (e) { d.out(`pc-gate: hourly: PC not reachable, stays pending (${errText(e)})\n`); return s; }
    if (rc === undefined) { d.out(`pc-gate: hourly ${raw} still running\n`); return s; }
    d.out(`pc-gate: hourly gate:fast ${raw} finished rc ${String(rc)}\n`);
    let failed: string[] = [];
    if (rc === 1) {
      try {
        const dest = join(d.dir, 'pc-gate', s.hourlyJobId ?? raw, 'out');
        await d.queue.fetch(raw, dest);
        const f = join(dest, 'fetch', SUMMARY_FETCH);
        if (existsSync(f)) failed = failedFromSummary(readFileSync(f, 'utf8'));
      } catch (e) { d.out(`pc-gate: hourly could not fetch results (${errText(e)})\n`); }
      if (failed.length === 0) failed = ['gate:fast'];
    }
    return stamp(hourlyFinished(s.hourly, d.now(), rc, failed), null, null);
  }
  try {
    if (!(await d.queue.ready())) { d.out('pc-gate: hourly not run (PC or job server not usable)\n'); return s; }
    const id = d.newId();
    const jobDir = join(d.dir, 'pc-gate', id, 'job');
    mkdirSync(jobDir, { recursive: true });
    try {
      d.prepare(mainSha, id, jobDir, true, hourlyFastBase(mainSha, s.hourly.state === 'pass' ? s.hourly.sha : null, s.lastGreenSha));
      const rawId = await d.queue.submit(id, jobDir);
      d.out(`pc-gate: submitted hourly gate:fast ${rawId} for ${mainSha.slice(0, 7)}\n`);
      return stamp(hourlySubmitted(s.hourly, mainSha, d.now()), rawId, id);
    } finally {
      rmSync(jobDir, { recursive: true, force: true });
    }
  } catch (e) {
    d.out(`pc-gate: hourly not run (${errText(e)})\n`);
    return s;
  }
}

/**
 * Append at most one state-change line (plus a heartbeat when due) to the notification queue the coordinator monitors.
 * Never throws; with no file (no HOME, no override) nothing is written. The dedupe key and heartbeat time are persisted in the status.
 */
export function emitNotices(d: Deps, s: StoredStatus): void {
  try {
    const file = notifyFile(d.env);
    if (!file) return;
    const now = d.now();
    const id = s.jobId ?? s.failure?.rawId ?? null;
    const n = notice({ now, status: s, lastKey: s.notifiedKey ?? null, logPath: id ? join(d.dir, 'pc-gate', id, 'out', 'output.log') : null });
    const hb = heartbeat(now, s, s.heartbeatAt ?? null);
    const lines = [n?.line, hb].filter((l): l is string => l !== null && l !== undefined);
    // First sighting of a pass records the key without a line (nothing to recover from).
    const key = n?.key ?? (s.state === 'pass' && !s.notifiedKey ? `green:${s.sha ?? '?'}` : null);
    if (lines.length > 0) {
      mkdirSync(dirname(file), { recursive: true });
      appendFileSync(file, `${redact(lines.join('\n'))}\n`);
    }
    if (key !== null || hb) writeStored(d.dir, { ...s, notifiedKey: key ?? s.notifiedKey ?? null, heartbeatAt: hb ? now.getTime() : (s.heartbeatAt ?? null) });
  } catch (e) { d.out(`pc-gate: notify failed (${errText(e)})\n`); }
}

export interface TickOpts {
  force?: boolean;
}

/** Mac load1 at or above which tick skips the PC calls (they stalled past 120 s at load 59). */
export const LOAD_SKIP = 28;
export const loadSkipLine = (load1: number): string => `pc-gate: skipped, Mac load1 ${load1.toFixed(1)} >= ${String(LOAD_SKIP)} (PC calls stall under this load); run again when load falls`;

/** pc:probe's verdict (same cache and flag); a throwing check counts as unknown, not down. */
async function downLine(d: Deps): Promise<string | undefined> {
  try { return await d.pcDown?.(); } catch { return undefined; }
}

export async function tick(d: Deps, o: TickOpts = {}): Promise<number> {
  if (!d.optIn()) {
    d.out('pc-gate: off (no-op); create .claude/pc-gate.on to enable\n');
    return 0;
  }
  const load = d.load1?.();
  if (load !== undefined && load >= LOAD_SKIP) {
    d.out(`${loadSkipLine(load)}\n`);
    return 0;
  }
  const down = await downLine(d);
  if (down) {
    d.out(`pc-gate: ${down}; tick does nothing (no cancel, no submit)\n`);
    return 0;
  }
  const lockOpts = { root: join(d.dir, 'locks') };
  mkdirSync(lockOpts.root, { recursive: true });
  if (!acquireLock(lockOpts, LOCK, makeOwner('pc-gate tick'))) {
    d.out('pc-gate: another tick holds the lock, skipping\n');
    return 0;
  }
  try {
    let s = readStored(d.dir);
    const mainSha = d.mainSha();
    const nightly = readNightly(d.dir);
    for (let step = 0; step < 2; step++) {
      const dec: Decision = decide({ now: d.now(), mainSha, status: s, nightly, optIn: true });
      const force = o.force === true && dec.action !== 'collect' && dec.action !== 'cancel-stale';
      if (dec.action === 'skip' && !force) {
        d.out(`pc-gate: skip (${dec.reason})\n`);
        break;
      }
      if (dec.action === 'collect') {
        s = await collect(d, s);
        writeStored(d.dir, s);
        if (s.state === 'pending') break;
      } else if (dec.action === 'cancel-stale') {
        if (dec.superseded === true && s.rawId) {
          // Never cancel a job that is executing or already finished: collect a finished one, leave a running one to its 60 min limit.
          let rc: number | undefined;
          let isQueued = false;
          try {
            rc = await d.queue.poll(s.rawId);
            if (rc === undefined) isQueued = (await d.queue.queued?.(s.rawId)) === true;
          } catch (e) {
            d.out(`pc-gate: superseded check failed, job stays pending (${errText(e)})\n`);
            break;
          }
          if (rc !== undefined) {
            s = await collect(d, s);
            writeStored(d.dir, s);
            o = { force: false };
            continue;
          }
          if (!isQueued) {
            d.out('pc-gate: pending job is not main but already executing: left to finish\n');
            break;
          }
        }
        let unreachable = false;
        try {
          if (s.rawId) await d.queue.cancel(s.rawId);
        } catch (e) {
          d.out(`pc-gate: cancel failed (${errText(e)})\n`);
          unreachable = isUnreachableError(errText(e));
        }
        if (unreachable) {
          s = { ...markUnreachable(s, d.now(), s.jobId ?? s.rawId), hourly: s.hourly, hourlyRawId: s.hourlyRawId, hourlyJobId: s.hourlyJobId, failure: s.failure, rawId: null, jobId: null, updatedAt: d.now().toISOString() };
          d.out(`pc-gate: ${dec.reason}: cancel failed, PC unreachable, recorded unreachable (job may still exist)\n`);
          writeStored(d.dir, s);
          break; // the PC is down: do not submit another job this tick
        }
        s = { ...expireStale(s, d.now()), hourly: s.hourly, hourlyRawId: s.hourlyRawId, hourlyJobId: s.hourlyJobId, failure: s.failure, rawId: null, jobId: null, updatedAt: d.now().toISOString() };
        d.out(`pc-gate: ${dec.reason}: cancelled, recorded not-run\n`);
        writeStored(d.dir, s);
      } else {
        s = await submitJob(d, s, mainSha);
        writeStored(d.dir, s);
        break;
      }
      o = { force: false };
    }
    if (d.hourly === true) {
      const h = await hourlyStep(d, s, mainSha, nightly);
      if (h !== s) { writeStored(d.dir, h); s = h; }
    }
    emitNotices(d, s);
    return 0;
  } finally {
    releaseLock(lockOpts, LOCK);
  }
}

export async function status(d: Deps): Promise<number> {
  const st = readStored(d.dir);
  let head: string | undefined;
  try {
    head = d.mainSha();
  } catch {
    head = undefined;
  }
  const stale0 = freshSubmitHint(st, head) !== null || tickStale(d.now(), st) !== null;
  const down = await downLine(d);
  if (down) d.out(`pc-gate: PC down (same verdict as pc:probe): ${down}\n`);
  if (!down && (st.state === 'pending' || st.state === 'unreachable' || stale0)) {
    let probe: boolean | undefined;
    try { probe = await d.queue.ready(); } catch { probe = false; }
    d.out(`${probeLine(st, stale0, probe) ?? ''}\n`);
  }
  const unr = unreachableLine(st);
  if (unr) d.out(`${unr}\n`);
  d.out(`${describe(st, head)}\n`);
  for (const l of detailLines(st)) d.out(`${l}\n`);
  const ok = passesOnMain(st, head, d.isAncestor);
  if (ok) d.out(`pc-gate: already passes on main ${ok.slice(0, 7)} (a later green run contains the failed sha ${(st.sha ?? '').slice(0, 7)}); the red above is not live\n`);
  const fresh = freshSubmitHint(st, head);
  if (fresh) d.out(`${fresh}\n`);
  const stale = tickStale(d.now(), st);
  if (stale) d.out(`${stale}\n`);
  return 0;
}

export async function main(argv: readonly string[], d: Deps): Promise<number> {
  const args = argv.filter((a) => a !== '--');
  const cmd = args[0];
  if (cmd === 'status') return await status(d);
  if (cmd === 'tick') return await tick(d);
  if (cmd === 'submit') return await tick(d, { force: args.includes('--force') });
  d.out('usage: pc-gate.ts <tick|status|submit [--force]>\n');
  return 2;
}

/** The real queue: the cpu-short lane through the job server client. poll() never blocks longer than POLL_TIMEOUT_MS. */
export function realQueue(env: Env, repo: string): GateQueue {
  const alias = remoteAlias(env, repo);
  const sink = { write: (): boolean => true } as unknown as NodeJS.WritableStream;
  let client: AheadClient | undefined;
  const q = (): AheadClient => {
    if (!alias) throw new CtlError('no PC remote configured (git config tte.remote)', NOT_RUN_UNREACHABLE);
    client ??= queueClient(defaultRemote(alias, env), { ...env }, repo, sink);
    return client;
  };
  return {
    ready: async () => Boolean(alias) && Boolean(userToken(env)) && (await q().caps()),
    submit: (id, dir, priority) => q().submitRaw('cpu-short', id, dir, priority),
    poll: async (rawId) => {
      let timer: NodeJS.Timeout | undefined;
      const wait = q().waitRaw(rawId);
      wait.catch(() => undefined);
      const timeout = new Promise<undefined>((res) => {
        timer = setTimeout(() => res(undefined), POLL_TIMEOUT_MS);
      });
      try {
        return await Promise.race([wait, timeout]);
      } finally {
        clearTimeout(timer);
      }
    },
    fetch: (rawId, dest) => q().fetchRaw(rawId, dest),
    cancel: (rawId) => q().cancelRaw(rawId),
    queued: async (rawId) => (await q().ahead(rawId)) > 0,
  };
}

const git = (cwd: string, args: string[]): string => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`git ${args[0] ?? ''} failed`);
  return r.stdout.trim();
};

/** Real job prep: a clean detached worktree of `sha` (so the snapshot is committed state only), bundle, unit-lane job scripts. */
export function realPrepare(repo: string): Deps['prepare'] {
  return (sha, id, jobDir, fast, fastBase) => {
    const wt = join(repo, '.scratch', 'pc-gate-wt');
    spawnSync('git', ['worktree', 'remove', '--force', wt], { cwd: repo });
    rmSync(wt, { recursive: true, force: true });
    git(repo, ['worktree', 'prune']);
    git(repo, ['worktree', 'add', '--detach', wt, sha]);
    try {
      const source = planSource(wt, id, { outDir: jobDir });
      const spec: JobSpec = {
        id, lane: 'unit', kind: 'gate', ...(fast ? { fast: true, ...(fastBase ? { fastBase } : {}) } : {}), command: [], env: {}, fetch: [SUMMARY_FETCH, GATE_LOGS_FETCH], preflight: false,
        source: { sha: source.sha, ...(source.ref ? { ref: source.ref } : {}), ...(source.sha256 ? { sha256: source.sha256 } : {}) },
      };
      const { jobSh, startSh } = renderJob(spec);
      writeFileSync(join(jobDir, 'job.sh'), jobSh, { mode: 0o755 });
      writeFileSync(join(jobDir, 'start.sh'), startSh, { mode: 0o755 });
      writeFileSync(join(jobDir, 'meta.json'), `${JSON.stringify({ id, lane: 'unit', sha: source.sha, bytes: source.bytes, kind: 'gate', ...(fast ? { fast: true } : {}) })}\n`);
    } finally {
      spawnSync('git', ['worktree', 'remove', '--force', wt], { cwd: repo });
    }
  };
}

function realDeps(): Deps {
  const repo = resolve(import.meta.dirname, '../..');
  const common = git(repo, ['rev-parse', '--path-format=absolute', '--git-common-dir']);
  const dir = join(common, 'tte-gate');
  const log = join(dir, 'pc-gate.log');
  mkdirSync(dir, { recursive: true });
  return {
    env: process.env,
    repo,
    dir,
    now: () => new Date(),
    mainSha: () => git(repo, ['rev-parse', 'main']),
    isAncestor: (a, b) => spawnSync('git', ['merge-base', '--is-ancestor', a, b], { cwd: repo }).status === 0,
    prepare: realPrepare(repo),
    hourly: true,
    queue: realQueue(process.env, repo),
    optIn: () => existsSync(join(repo, '.claude', 'pc-gate.on')),
    load1: () => loadavg()[0] ?? 0,
    pcDown: async () => {
      const dd = realDownDeps(repo);
      return dd ? (await checkPcDown(dd))?.line : undefined;
    },
    newId: () => newId('unit'),
    out: (s) => {
      const t = redact(s);
      process.stdout.write(t);
      appendFileSync(log, t);
    },
  };
}

if (process.argv[1]?.endsWith('pc-gate.ts')) {
  main(process.argv.slice(2), realDeps()).then((c) => process.exit(c), (e: unknown) => {
    process.stderr.write(`pc-gate: ${errText(e)}\n`);
    process.exit(0);
  });
}

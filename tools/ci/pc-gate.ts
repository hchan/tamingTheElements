/**
 * PC periodic gate, IO shell (always-5 S11). Pure decisions live in pc-gate-logic.ts.
 *   tick            collect a finished job, cancel a stale one, then submit `gate:commit` on local main when due (new sha, at most once an hour unless red/not-run/unreachable);
 *   status          print the recorded status (always exit 0)
 *   submit --force  submit now, ignoring the window and the "sha already tested" rule (a pending job is never doubled)
 * Opt-in: `.claude/pc-gate.on` (gitignored). Without it tick/submit do nothing and say so.
 * The job is the unit lane (pc-job.ts kind gate) on the queue lane `cpu-short`. The Mac only pulls: no Mac fallback,
 * and only this gate's own job id is ever cancelled. Status: `<git common dir>/tte-gate/pc-gate-status.json` (+ history jsonl).
 * Exit: 0 normally (skips and not-runs are not failures), 2 usage. Every printed line goes through redact().
 * launchd template: tools/ci/launchd/dev.tte.pc-gate.plist.tmpl (StartInterval 300, not installed by this file).
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { loadavg } from 'node:os';
import { join, resolve } from 'node:path';
import { isUnknownStateError } from '../gpu-queue/client-pure';
import { releaseLease } from './lease';
import { acquireTickLease } from './tick-lock';
import { newId } from './e2e-route-remote';
import { git, realPrepare, realQueue, NOT_RUN_UNREACHABLE, POLL_TIMEOUT_MS, SUMMARY_FETCH, GATE_LOGS_FETCH, type GateQueue } from './pc-gate-real';
import { logFallback, type FallbackEntry } from './fallback-log';
import { realRerun, type Rerun } from './pc-gate-fallbacks';
import { checkPcDown, realDownDeps } from './gate-pc-down';
import { cacheFile } from './pc-probe';
import { flagFileFor } from './pc-flag';
import { nextSlotSuffix } from './pc-gate-next-slot';
import { nightlyWindowSkipReason, behindMainNote, RUNNING_CANCEL_MS, mayCancelPending, decide, expireStale, isUnreachableError, markUnreachable, osOffsetMin, type Decision } from './pc-gate-logic';
import { ledgerVerdicts,readMainLogChecked, type GateMissFacts } from './gate-miss';
import { osLocalMinutes } from './os-local-clock';
import { redact } from './redact';
import { tickBudgetMs, budgetSpent, budgetLine } from './pc-gate-budget';
import { resubmitNote } from './pc-gate-resubmit';
import { readNightly,readNightlyStart } from './pc-gate-nightly';
import { LEDGER_FILE, readLedger } from './pc-run-ledger';
import { containsMerge, settleUnverified } from './repo-unverified';

/** Short local zone name (e.g. MST) for the nightly-window resume line; empty when ICU has none. */
const tzAbbrev = (t: Date): string => new Intl.DateTimeFormat('en-US', { timeZoneName: 'short' }).formatToParts(t).find((p) => p.type === 'timeZoneName')?.value ?? '';

type Env = Readonly<Record<string, string | undefined>>;
export { SUMMARY_FETCH, GATE_LOGS_FETCH, NOT_RUN_UNREACHABLE, POLL_TIMEOUT_MS, realPrepare, realQueue, type GateQueue };
const LOCK = 'pc-gate-tick';
/** Tick lease: a tick is short; the hard deadline frees a hung one, and heartbeatMs is a third of it because a tick does not heartbeat. */
export const TICK_LEASE_TTL_MS = 10 * 60_000;

export interface Deps {
  env: Env;
  repo: string;
  /** The shared tte-gate dir. */
  dir: string;
  /** Builder worktrees root for `status` check lines; absent means `<dir>/../../.claude/worktrees` (tests inject a temp dir so the real worktrees never leak in). */
  worktreesDir?: string;
  now: () => Date;
  /** OS-minus-Node local shift in minutes (real deps: from `date +%H%M`); absent means 0. */
  localOffsetMin?: () => number;
  mainSha: () => string;
  /** Main log and gate verdicts for the MISSED alarm; absent in tests that do not care (no alarm: nothing is known to be owed). */
  /** `{ error }` = the main log is unknown (git failed): alarmed as UNKNOWN, never counted as zero misses. */
  gateFacts?: () => Pick<GateMissFacts, 'mainLog' | 'verdicts'> | { error: string };
  /** Builds the job dir for `sha` under `jobDir` (bundle, job.sh, start.sh, meta.json); `fast` runs gate:fast. */
  prepare: (sha: string, id: string, jobDir: string, fast?: boolean, fastBase?: string) => void;
  queue: GateQueue;
  /** True when `.claude/pc-gate.on` exists. */
  optIn: () => boolean;
  /** Mac load1 (real deps: os.loadavg). Absent in tests that do not care; at or above LOAD_SKIP the tick skips its calls. */
  load1?: () => number;
  /** The shared pc:probe verdict (cache or one probe): a line when the PC is measured down, else undefined. Absent in tests that do not care. */
  pcDown?: () => Promise<string | undefined>;
  /** Epoch ms of the cached pc:probe (or down flag) behind `pcDown`, ignoring its TTL; absent or undefined = age unknown. */
  pcProbeAt?: () => number | undefined;
  newId: () => string;
  /** Liveness of a local pid (default: signal 0); injected in tests. */
  pidAlive?: (pid: number) => boolean;
  out: (s: string) => void;
  /** True when commit `a` is an ancestor of (or equal to) `b`. Absent in tests that do not care: no "already passes" line. */
  isAncestor?: (a: string, b: string) => boolean;
  /** Fallback log sink (fallback-log.ts); absent in tests that do not care. Must never throw. */
  fallback?: (e: Omit<FallbackEntry, 'ts'>) => void;
  /** red-classify: re-run failing unit specs alone for sha; absent: no classification. */
  rerun?: (sha: string | null) => Rerun;
  /** status-fallback: probe timeout in ms (default STATUS_PROBE_TIMEOUT_MS). */
  probeTimeoutMs?: number;
  /** Tree sha of a commit (`git rev-parse <sha>^{tree}`) for the evidence ledger; absent: no row. */
  treeOf?: (sha: string) => string;
  /** Watchdog exit (real deps: process.exit); default process.exit. Tests inject a recorder. */
  exit?: (code: number) => void;
}

/** Hard cap for one tick (launchd never starts a new run while a hung one lives: 2026-12-01 15:13-17:10 silence). */
export const TICK_MAX_MS = 240_000;
const WATCHDOG_EXIT_CODE = 124;

/** Largest delay Node's setTimeout accepts; above it the timer fires after about 1 ms. */
const TIMER_MAX_MS = 2_147_483_647;

/** Lenient parse: plain decimal digits, a positive value within the timer limit, else the default. */
export function tickMaxMs(env: Env): number {
  const raw = env.TTE_TICK_MAX_MS;
  if (raw === undefined || !/^\d+$/.test(raw)) return TICK_MAX_MS;
  const n = Number(raw);
  return n > 0 && n <= TIMER_MAX_MS ? n : TICK_MAX_MS;
}


export { statusFile, historyFile, readStored, errText, type StoredStatus } from './pc-gate-store';
export { emitNotices, emitMissedAlarm, missedUnknownLine, emitSloBreaches, emitStalledAlarms } from './pc-gate-alarms';
import { failedFromSummary, collect, submitJob, recordRun, recordNotRunEvidence, noJobId } from './pc-gate-collect';
export { failedFromSummary };
import { statusFile, readStored, writeStored, errText, markTick } from './pc-gate-store';
import { unreadableLine, describe, detailLines, passesOnMain, downLine, status, builderJobLines } from './pc-gate-status';
export { unreadableLine, describe, detailLines, passesOnMain, status };
import { emitNotices, emitMissedAlarm, emitSloBreaches, emitStalledAlarms } from './pc-gate-alarms';

export { NIGHTLY_CORRUPT_MAX_AGE_MS, readNightly, readNightlyStart, type NightlyIo } from './pc-gate-nightly';


export interface TickOpts {
  force?: boolean;
  /** Soft budget (ms) from tick start; checked between steps (main passes it for `tick`, not `submit`). */
  budgetMs?: number;
}

/** Mac load1 at or above which tick skips the PC calls (they stalled past 120 s at load 59). */
export const LOAD_SKIP = 28;
export const loadSkipLine = (load1: number): string => `pc-gate: skipped, Mac load1 ${load1.toFixed(1)} >= ${String(LOAD_SKIP)} (PC calls stall under this load); run again when load falls`;

/** A due gate submit still runs at high Mac load (the reserved job skips the PC load wait). An unverified merge is left out on purpose: it never submits under load. */
function gateDue(d: Deps): boolean {
  try {
    const nightly = readNightly(d.dir);
    return decide({ now: d.now(), localOffsetMin: d.localOffsetMin?.() ?? 0, mainSha: d.mainSha(), status: readStored(d.dir), nightly, nightlyStartedAt: nightly === 'pending' ? readNightlyStart(d.dir) : null, optIn: true }).action === 'run';
  } catch { return false; }
}

/** Age of the cached probe behind a down verdict, e.g. `12s ago`; `age unknown` without a cache entry. */
export function probeAgeText(d: Deps): string {
  const at = d.pcProbeAt?.();
  if (at === undefined) return 'age unknown';
  const s = Math.max(0, Math.round((d.now().getTime() - at) / 1000));
  return s < 120 ? `${String(s)}s ago` : `${String(Math.round(s / 60))} min ago`;
}

/**
 * One tick. A completed one leaves its time for the `no tick` alarm; a tick that throws, or is turned away by another
 * tick's lock (the holder may be hung), does not.
 */
export async function tick(d: Deps, o: TickOpts = {}): Promise<number> {
  let turnedAway = false;
  const code = await runTick(d, o, () => { turnedAway = true; });
  if (!turnedAway && d.optIn()) markTick(d.dir, d.now());
  return code;
}

async function runTick(d: Deps, o: TickOpts, onLocked: () => void): Promise<number> {
  if (!d.optIn()) {
    d.out('pc-gate: off (no-op); create .claude/pc-gate.on to enable\n');
    return 0;
  }
  const t0 = Date.now();
  const spent = (): boolean => o.budgetMs !== undefined && budgetSpent(t0, Date.now(), o.budgetMs);
  emitMissedAlarm(d);
  emitSloBreaches(d);
  emitStalledAlarms(d);
  for (const l of await builderJobLines(d)) d.out(`${l}\n`);
  const load = d.load1?.();
  // Under load a due submit still runs (gateDue); otherwise only the cheap collect step runs, never a submit or cancel.
  const collectOnly = load !== undefined && load >= LOAD_SKIP && !gateDue(d);
  if (collectOnly) d.out(`pc-gate: Mac load1 ${load.toFixed(1)} >= ${String(LOAD_SKIP)}: collect-only (no submit, no cancel)\n`);
  if (spent()) {
    d.out(`${budgetLine('pc probe')}\n`);
    return 0;
  }
  const down = await downLine(d);
  if (down) {
    d.out(`pc-gate: skip (pc down, probe ${probeAgeText(d)})\n`);
    return 0;
  }
  const held = acquireTickLease(join(d.dir, 'locks'), LOCK, { ttlHard: TICK_LEASE_TTL_MS, heartbeatMs: TICK_LEASE_TTL_MS / 3, log: (l) => d.out(`pc-gate: ${l}\n`) });
  if (!held) {
    d.out('pc-gate: another tick holds the lock, skipping\n');
    onLocked();
    return 0;
  }
  try {
    let s = readStored(d.dir);
    const bad = unreadableLine(s);
    if (bad) {
      // A corrupt state file may hold a red or a freeze: never read it as "never run" and overwrite it with a fresh submit (the red would vanish).
      d.out(`${bad}\n`);
      d.out(`pc-gate: UNREADABLE state ${statusFile(d.dir)}: treated as not green, tick does nothing and leaves the file as is\n`);
      return 0;
    }
    const mainSha = d.mainSha();
    const nightly = readNightly(d.dir);
    for (let step = 0; step < 2; step++) {
      // Merges merge:queue kept UNVERIFIED: a covering pass clears them (also one collected in the step before); an open one on main skips the clock-hour limit.
      const owed = settleUnverified(d.dir, s.lastGreenSha, d.isAncestor);
      if (owed.cleared.length) d.out(`pc-gate: pass ${(s.lastGreenSha ?? '').slice(0, 7)} covers unverified merge(s) ${owed.cleared.map((c) => c.slice(0, 7)).join(', ')}: cleared\n`);
      const unverified = owed.open.some((sha) => containsMerge(mainSha, sha, d.isAncestor));
      const dec: Decision = decide({ now: d.now(), localOffsetMin: d.localOffsetMin?.() ?? 0, mainSha, status: s, nightly, nightlyStartedAt: nightly === 'pending' ? readNightlyStart(d.dir) : null, optIn: true, unverified });
      if (spent()) {
        d.out(`${budgetLine(dec.action)}\n`);
        break;
      }
      const force = o.force === true && dec.action !== 'collect' && dec.action !== 'cancel-stale';
      if (dec.action === 'skip' && !force) {
        const reason = dec.reason === 'nightly window 22:30-07:00' ? nightlyWindowSkipReason(d.now(), tzAbbrev(d.now()), d.localOffsetMin?.() ?? 0) : dec.reason;
        d.out(`pc-gate: skip (${reason})${nextSlotSuffix(dec.reason, d.now(), d.localOffsetMin?.() ?? 0)}\n`);
        const rn = dec.reason.startsWith('nightly window') ? resubmitNote(d.now(), s.resubmitDueAt, d.localOffsetMin?.() ?? 0) : null;
        if (rn) {
          if (rn.line) d.out(rn.line);
          if (s.resubmitDueAt !== rn.dueAt) writeStored(d.dir, { ...s, resubmitDueAt: rn.dueAt });
        }
        break;
      }
      if (collectOnly && dec.action !== 'collect' && dec.action !== 'cancel-stale') {
        d.out(`pc-gate: ${dec.action} not run under load; ${loadSkipLine(load ?? 0)}\n`);
        break;
      }
      if (dec.action === 'collect') {
        s = await collect(d, s);
        writeStored(d.dir, s);
        if (s.state === 'pending') {
          const note = behindMainNote(s, mainSha, d.now());
          if (note) d.out(note);
          break;
        }
      } else if (dec.action === 'cancel-stale') {
        if (s.rawId) {
          // Never cancel a job that is executing or already finished: collect a finished one, leave a running one alone until RUNNING_CANCEL_MS after it started.
          let rc: number | undefined;
          let isQueued = false; // set from the server state below
          let srv: 'queued' | 'running' | 'final' | 'missing' | undefined;
          try {
            rc = await d.queue.poll(s.rawId);
            if (rc === undefined && d.queue.state) srv = await d.queue.state(s.rawId);
            else if (rc === undefined) srv = (await d.queue.queued?.(s.rawId)) === true ? 'queued' : 'running';
          } catch (e) {
            if (isUnknownStateError(errText(e))) {
              // The server reports a state it does not know (lost job): record it not-run so the tick resubmits on main.
              s = { ...expireStale(s, d.now(), { rollover: dec.slotRollover === true }), failure: s.failure, rawId: null, jobId: null, runningSince: null, updatedAt: d.now().toISOString() };
              recordRun(d, s, noJobId(s), dec.reason);
              recordNotRunEvidence(d, s, noJobId(s));
              d.out(`pc-gate: ${dec.reason}: server reports the job as lost (${errText(e)}), recorded not-run\n`);
              writeStored(d.dir, s);
              o = { ...o, force: false };
              continue;
            }
            d.out(`pc-gate: superseded check failed, job stays pending (${errText(e)})\n`);
            break;
          }
          if (rc !== undefined) {
            s = await collect(d, s);
            writeStored(d.dir, s);
            o = { ...o, force: false };
            continue;
          }
          // Trust the server state: only `queued` is cancelled at once; `running` counts its cap from its first sighting; a job the server no longer lists is not cancelled, just recorded not-run.
          let runMs = d.now().getTime() - (s.pendingSince ?? 0);
          if (srv === 'queued') isQueued = true;
          else if (srv === 'running') {
            const since = s.runningSince ?? d.now().getTime();
            s = { ...s, runningSince: since };
            writeStored(d.dir, s);
            runMs = d.now().getTime() - since;
          }
          if (srv === 'final') {
            s = await collect(d, s);
            writeStored(d.dir, s);
            o = { ...o, force: false };
            continue;
          }
          if (srv === 'missing') {
            s = { ...expireStale(s, d.now(), { rollover: dec.slotRollover === true }), failure: s.failure, rawId: null, jobId: null, runningSince: null, updatedAt: d.now().toISOString() };
            recordRun(d, s, noJobId(s), dec.reason);
            recordNotRunEvidence(d, s, noJobId(s));
            d.out(`pc-gate: ${dec.reason}: server no longer lists the job, recorded not-run\n`);
            writeStored(d.dir, s);
            o = { ...o, force: false };
            continue;
          }
          if (collectOnly) {
            d.out(`pc-gate: pending job not finished; cancel skipped under load (${loadSkipLine(load ?? 0)})\n`);
            break;
          }
          if (!mayCancelPending(isQueued, runMs)) {
            d.out(`pc-gate: pending job is already executing: left to finish (cancelled only past ${String(RUNNING_CANCEL_MS / 60_000)} min)\n`);
            break;
          }
        }
        if (collectOnly) {
          d.out(`pc-gate: ${dec.reason}: cancel skipped under load (${loadSkipLine(load ?? 0)})\n`);
          break;
        }
        let unreachable = false;
        try {
          if (s.rawId) await d.queue.cancel(s.rawId, `pc-gate supersede: ${dec.reason}`);
        } catch (e) {
          d.out(`pc-gate: cancel failed (${errText(e)})\n`);
          unreachable = isUnreachableError(errText(e));
        }
        if (unreachable) {
          s = { ...markUnreachable(s, d.now(), s.jobId ?? s.rawId), failure: s.failure, rawId: null, jobId: null, updatedAt: d.now().toISOString() };
          recordRun(d, s, noJobId(s), 'cancel failed, PC unreachable');
          d.out(`pc-gate: ${dec.reason}: cancel failed, PC unreachable, recorded unreachable (job may still exist)\n`);
          writeStored(d.dir, s);
          break; // the PC is down: do not submit another job this tick
        }
        s = { ...expireStale(s, d.now(), { rollover: dec.slotRollover === true }), failure: s.failure, rawId: null, jobId: null, runningSince: null, updatedAt: d.now().toISOString() };
        recordRun(d, s, noJobId(s), dec.reason);
        recordNotRunEvidence(d, s, noJobId(s));
        d.out(`pc-gate: ${dec.reason}: cancelled, recorded not-run\n`);
        writeStored(d.dir, s);
      } else {
        s = await submitJob(d, s, mainSha, dec.action === 'run' ? dec.priority : undefined);
        writeStored(d.dir, s);
        break;
      }
      o = { ...o, force: false };
    }
    emitNotices(d, s);
    return 0;
  } finally {
    releaseLease(held.lease);
  }
}

export async function main(argv: readonly string[], d: Deps): Promise<number> {
  const args = argv.filter((a) => a !== '--');
  const cmd = args[0];
  if (cmd === 'status') return await status(d);
  if (cmd === 'tick' || cmd === 'submit') {
    // The lease holder dies with the process, so the next tick reclaims a dead-pid lease at once.
    const ms = tickMaxMs(d.env);
    const timer = setTimeout(() => {
      try { d.out(`pc-gate: WATCHDOG exit after ${ms} ms\n`); emitStalledAlarms(d, ms); } finally { (d.exit ?? process.exit)(WATCHDOG_EXIT_CODE); }
    }, ms);
    timer.unref();
    try {
      return cmd === 'tick' ? await tick(d, { budgetMs: tickBudgetMs(d.env) }) : await tick(d, { force: args.includes('--force') });
    } finally {
      clearTimeout(timer);
    }
  }
  d.out('usage: pc-gate.ts <tick|status|submit [--force]>\n');
  return 2;
}


/** `repoOverride` is a test seam (a fixture repo); production passes nothing. */
export function realDeps(repoOverride?: string): Deps {
  const repo = repoOverride ?? resolve(import.meta.dirname, '../..');
  const common = git(repo, ['rev-parse', '--path-format=absolute', '--git-common-dir']);
  const dir = join(common, 'tte-gate');
  const log = join(dir, 'pc-gate.log');
  mkdirSync(dir, { recursive: true });
  return {
    env: process.env,
    repo,
    dir,
    now: () => new Date(),
    exit: (c) => process.exit(c),
    localOffsetMin: () => osOffsetMin(osLocalMinutes(), new Date()),
    mainSha: () => git(repo, ['rev-parse', 'main']),
    gateFacts: () => {
      const log = readMainLogChecked(repo);
      return log.ok ? { mainLog: log.log, verdicts: ledgerVerdicts(readLedger(join(dir, LEDGER_FILE))) } : { error: log.error };
    },
    treeOf: (sha) => git(repo, ['rev-parse', `${sha}^{tree}`]),
    isAncestor: (a, b) => spawnSync('git', ['merge-base', '--is-ancestor', a, b], { cwd: repo }).status === 0,
    prepare: realPrepare(repo, { reserved: true }),
    queue: realQueue(process.env, repo),
    optIn: () => existsSync(join(repo, '.claude', 'pc-gate.on')),
    load1: () => loadavg()[0] ?? 0,
    pcDown: async () => {
      const dd = realDownDeps(repo);
      return dd ? (await checkPcDown(dd))?.line : undefined;
    },
    pcProbeAt: () => {
      try {
        const f = cacheFile(repo);
        for (const file of [f, flagFileFor(f)]) {
          const at = (JSON.parse(readFileSync(file, 'utf8')) as { at?: unknown }).at;
          if (typeof at === 'number') return at;
        }
      } catch { /* unknown */ }
      return undefined;
    },
    newId: () => newId('unit'),
    fallback: (e) => { logFallback(process.env, e); },
    rerun: (sha) => realRerun(repo, sha),
    out: (s) => {
      const t = redact(s).replace(/^pc-gate:/gm, `${new Date().toISOString()} pc-gate:`);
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

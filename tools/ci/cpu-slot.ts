/**
 * `tsx tools/ci/cpu-slot.ts -- <cmd...>`: makes a heavy check single-flight. Takes one of TTE_CPU_SLOTS (default 2) named
 * locks (gate-locks.ts) under <git common dir>/tte-cpu-slots, waits while all are held or load1 is above the cap, then runs
 * the command with TTE_CPU_SLOT_HELD=1 so nested wrappers pass through. TTE_CPU_SLOTS=0, CI, TTE_CPU_SLOT_SKIP=1 (unattended nightly/PC gates) and an ancestor-held slot are
 * pass-through. TTE_CPU_SLOT_QUEUE=1 (set by merge-queue.ts only) may also take one extra reserved lock `cpu-slot-q`, so builder gates
 * cannot starve the merge queue; the default slot count is unchanged. Load above the cap at start skips the wait and exits 75 at once (it prints `cpu-slot: load1 N > cap N, did not wait, command NOT run`; TTE_CPU_LOAD_WAIT=1 restores the wait; gate:commit run from a builder worktree under .claude/worktrees waits by default, TTE_CPU_LOAD_WAIT=0 opts out; see loadWaitDefault). Wait timeout (builder-worktree gate:commit 25 min at high load; else 3 min at high load, else 30 min) exits 75 with `cpu-slot: wait timed out after N s, command NOT run` and runs nothing else (no fallback; tools/ci/cpu-fallback.ts stays a manual tool). While waiting, the gate is dropped with exit 76 (not run) once its branch is merged into main or in queue.md (cpu-slot-cancel.ts; TTE_CPU_SLOT_NO_CANCEL=1 disables). merge-queue.ts sets TTE_CPU_SLOT_PRIORITY=high on its checks (FIFO among high waiters: shouldDefer). TTE_CPU_SLOT_PRIORITY=high (process-epic gates) lets a waiter go ahead of normal waiters, which defer to it at most PRIORITY_MAX_DEFER_MS (10 min), so none starve. Long balance/sim runs (TTE_CPU_SLOT_LONG=1 or a balance or sim:match command) take at most slots-1 slots, so a short gate:fast always finds one free (isLongJob). TTE_CPU_LOCK_ROOT relocates the locks (tests only); TTE_CPU_LOAD_CAP sets the cap.
 */
import { SLOT_ENV } from './cpu-slot-release';
import { sleep } from '../sleep';
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readdirSync } from 'node:fs';
import { cpus, loadavg } from 'node:os';
import { join } from 'node:path';
import { parseCommand, pidAlive } from './browser-slot';
import { positiveMs } from './browser-slot-args';
import { sweepStaleTickets } from './pid-reuse';
import { acquireLock, lockHolder, makeOwner, releaseLock } from './gate-locks';

export const EXIT_CPU_SLOT_TIMEOUT = 75;
/** Exit when the waiting gate was dropped because its branch is merged or queued (tools/ci/cpu-slot-cancel.ts); the gate did NOT run. */
export const EXIT_CPU_SLOT_CANCELLED = 76;
export const CANCELLED = 'cpu-slot-cancelled';
export const CPU_POLL_MS = 10_000;
export const CPU_WAIT_TIMEOUT_MS = 30 * 60_000;
/** Max wait while load1 is above the cap: then run the manual fallback instead of stalling (gate-commit-cpu-slot-fast-fail). */
export const CPU_LOAD_WAIT_MS = 3 * 60_000;
/** Max load-over-cap wait for gate:commit in a builder worktree before any fallback (cpu-slot-fallback-not-a-gate). */
export const CPU_BUILDER_LOAD_WAIT_MS = 25 * 60_000;
type Env = Record<string, string | undefined>;

/** True for `gate.ts commit` run from a builder worktree (cwd under .claude/worktrees). */
function isBuilderGate(cmd: readonly string[], cwd: string): boolean {
  return /gate\.ts commit(\s|$)/.test(cmd.join(' ')) && /[\\/]\.claude[\\/]worktrees[\\/]/.test(cwd);
}

/**
 * True when a load-over-cap start should wait for a slot instead of running the targeted fallback at once.
 * TTE_CPU_LOAD_WAIT=1 waits, =0 skips. Unset: wait only for `gate.ts commit` run from a builder worktree
 * (cwd under .claude/worktrees) and never for the merge queue (TTE_CPU_SLOT_QUEUE=1); the nightly and main-checkout gates are unchanged.
 */
export function loadWaitDefault(cmd: readonly string[], cwd: string, env: Env): boolean {
  const v = env['TTE_CPU_LOAD_WAIT'];
  if (v === '1') return true;
  if (v === '0') return false;
  if (env['TTE_CPU_SLOT_QUEUE'] === '1') return false;
  return isBuilderGate(cmd, cwd);
}

/** Load wait cap: long when loadWaitDefault says a builder-worktree gate:commit waits, else the short CPU_LOAD_WAIT_MS. */
export function loadWaitMs(cmd: readonly string[], cwd: string, env: Env): number {
  return loadWaitDefault(cmd, cwd, env) && isBuilderGate(cmd, cwd) ? CPU_BUILDER_LOAD_WAIT_MS : CPU_LOAD_WAIT_MS;
}

/** Mac load1 below this allows one extra slot when TTE_CPU_SLOTS is not set. */
export const CPU_ADAPTIVE_LOAD1 = 20;

/** Slot count from TTE_CPU_SLOTS: unset -> 2 (3 when load1 < 20), 0 -> 0 (passthrough), garbage -> 2. An explicit env value always wins. */
export function slotCount(env: Env, load1?: number): number {
  const raw = env['TTE_CPU_SLOTS'];
  if (raw === undefined || raw === '') return typeof load1 === 'number' && Number.isFinite(load1) && load1 >= 0 && load1 < CPU_ADAPTIVE_LOAD1 ? 3 : 2;
  return /^\d+$/.test(raw) ? Number(raw) : 2;
}

/** Load cap from TTE_CPU_LOAD_CAP: plain decimal only, else 1.5 * cores. An explicit '0' disables the guard. */
export function loadCapOf(env: Env, cores: number): number {
  const raw = env['TTE_CPU_LOAD_CAP'];
  return raw !== undefined && /^\d+(\.\d+)?$/.test(raw) ? Number(raw) : 1.5 * cores;
}

/** Pure load guard: wait while load1 is above the cap (cap <= 0 disables the guard). */
export function shouldWaitForLoad(load1: number, cap: number): boolean {
  return cap > 0 && load1 > cap;
}

/** Pure wait-vs-fallback decision: high load waits at most loadWaitMs, a busy slot at most slotWaitMs. */
export function decideWait(load1: number, cap: number, waitedMs: number, loadWaitMs = CPU_LOAD_WAIT_MS, slotWaitMs = CPU_WAIT_TIMEOUT_MS): 'wait' | 'run-manual-fallback' {
  const limit = shouldWaitForLoad(load1, cap) ? Math.min(loadWaitMs, slotWaitMs) : slotWaitMs;
  return waitedMs >= limit ? 'run-manual-fallback' : 'wait';
}

/** The single line printed on a wait timeout (exit 75): the command did not run and no fallback ran. */
export function timeoutLine(timeoutMs: number): string {
  return `cpu-slot: wait timed out after ${String(Math.round(timeoutMs / 1000))} s, command NOT run`;
}

/** The single line printed when skipLoadWait gives up on load (exit 75); waitedMs is 0 unless load rose during a slot wait. */
export function loadRefusalLine(load: number, cap: number, waitedMs: number): string {
  const how = waitedMs > 0 ? `stopped waiting after ${String(Math.round(waitedMs / 1000))} s` : 'did not wait';
  return `cpu-slot: load1 ${load.toFixed(1)} > cap ${cap.toFixed(1)}, ${how}, command NOT run`;
}

/** True for `check-builder.ts ... --pc-only`: it only submits to the PC and waits, so it takes no local cpu slot (check-builder-pc-only-no-cpu-slot-1219). */
export function isPcOnlyCheckBuilder(cmd: readonly string[]): boolean {
  return cmd.some((a) => /(^|[\\/])check-builder\.ts$/.test(a)) && cmd.includes('--pc-only');
}

export function isPassthrough(env: Env): boolean {
  return slotCount(env) === 0 || Boolean(env['CI']) || env['TTE_CPU_SLOT_SKIP'] === '1' || env['TTE_CPU_SLOT_HELD'] === '1';
}

export interface SlotWait { root: string; slots: number; pollMs: number; timeoutMs: number; loadTimeoutMs?: number; /** Over the cap on the first check: return at once (manual fallback) instead of waiting. */ skipLoadWait?: boolean; /** Told the load1 that made skipLoadWait give up, and the ms waited before it (0: never slept). */ onLoadRefusal?: (load: number, waitedMs: number) => void; load: () => number; cap: number; sleep: (ms: number) => Promise<void>; now: () => number
  /** Wait-progress sink (stderr in main); omitted in most tests. */
  log?: (msg: string) => void; logEveryMs?: number
  /** Receives every lease reclaim decision (dead pid, stale heartbeat, past deadline) from gate-locks/lease.ts; main appends to cpu-slot-lease.log. */
  reclaimLog?: (line: string) => void
  /** Merge-queue caller: may also take the reserved slot after the normal ones are held. */
  queue?: boolean
  /** Long job (balance/sim runs, 60-80 min): may take at most slots-1 normal slots, so a short gate:fast always finds one free. */
  long?: boolean
  /** 'high' (TTE_CPU_SLOT_PRIORITY=high): goes ahead of normal waiters, which defer to it for at most PRIORITY_MAX_DEFER_MS. */
  priority?: 'high'
  /** Polled while waiting: a reason drops the wait (acquireSlot returns CANCELLED); undefined keeps waiting. */
  cancel?: () => string | undefined; onCancel?: (reason: string) => void }

export const RESERVED_SLOT = 'cpu-slot-q';

export const WAIT_LOG_MS = 60_000;
/** A normal waiter yields to live high-priority waiters (TTE_CPU_SLOT_PRIORITY=high, process-epic gates) for at most this long. */
export const PRIORITY_MAX_DEFER_MS = 10 * 60_000;
const HIGH_PREFIX = 'cpu-high-';

/** Live high-priority tickets (`cpu-high-<pid>`) other than `selfPid`, with their start times. */
export function highWaiters(root: string, selfPid: number): { pid: number; at: number }[] {
  const out: { pid: number; at: number }[] = [];
  for (const f of readdirSync(root)) {
    const m = /^cpu-high-(\d+)\.lock$/.exec(f);
    if (!m || Number(m[1]) === selfPid) continue;
    const o = lockHolder({ root }, f.replace(/\.lock$/, ''));
    if (o && alive(o.pid)) out.push({ pid: o.pid, at: o.startedAt });
  }
  return out;
}

/** True when another live high-priority waiter holds a `cpu-high-<pid>` ticket. */
export function highWaiterPresent(root: string, selfPid: number): boolean {
  return highWaiters(root, selfPid).length > 0;
}

/**
 * Pure ordering: must this waiter hold back from the free slot? A normal waiter yields to any live high waiter for at most
 * PRIORITY_MAX_DEFER_MS; a high waiter yields only to older high waiters (FIFO by start time, then pid), so the oldest high waiter
 * takes the next free slot. Never preempts a holder and never changes the slot count.
 */
export function shouldDefer(self: { pid: number; at: number; high: boolean }, highs: readonly { pid: number; at: number }[], waitedMs: number): boolean {
  if (self.high) return highs.some((h) => h.at < self.at || (h.at === self.at && h.pid < self.pid));
  return waitedMs < PRIORITY_MAX_DEFER_MS && highs.length > 0;
}
const alive = (pid: number): boolean => { try { process.kill(pid, 0); return true; } catch { return false; } };

/** 1-based queue position of `pid` among live waiters (wait tickets `cpu-wait-<pid>`), ordered by start time then pid. */
export function queuePosition(root: string, pid: number): { pos: number; total: number } {
  const w: { pid: number; at: number }[] = [];
  for (const f of readdirSync(root)) {
    const m = /^cpu-wait-(\d+)\.lock$/.exec(f);
    const o = m ? lockHolder({ root }, f.replace(/\.lock$/, '')) : undefined;
    if (o && alive(o.pid)) w.push({ pid: o.pid, at: o.startedAt });
  }
  w.sort((a, b) => a.at - b.at || a.pid - b.pid);
  const i = w.findIndex((x) => x.pid === pid);
  return { pos: i < 0 ? w.length + 1 : i + 1, total: w.length };
}

/** One progress line: queue position, wait so far, why (slots held or load). */
export function waitMessage(pos: number, total: number, waitedMs: number, load: number, cap: number, holders: string = ''): string {
  const why = shouldWaitForLoad(load, cap) ? `load1 ${load.toFixed(1)} > cap ${cap.toFixed(1)}` : 'all slots held';
  return `cpu-slot: waiting, queue position ${String(pos)} of ${String(total)}, waited ${String(Math.round(waitedMs / 1000))}s (${why})${holders ? `; holders: ${holders}` : ''}`;
}

/** Pure: slot holders as `slot-1 pid 123 12m (cmd)`, ages from startedAt; empty list -> ''. */
export function formatHolders(h: readonly { name: string; pid: number; startedAt: number; cmd: string }[], nowMs: number): string {
  return h.map((x) => `${x.name} pid ${String(x.pid)} ${String(Math.round(Math.max(0, nowMs - x.startedAt) / 60_000))}m (${x.cmd.slice(0, 40)})`).join(', ');
}

/** Printed on SIGTERM/SIGHUP (exit 143/129 style) while still queued: the gate did not fail and did not run. */
export const STILL_QUEUED_LINE = 'cpu-slot: terminated while still queued for a CPU slot; this is NOT a gate failure and the gate did not run (do not read 143/144 as a hang; rerun and keep waiting)';

/** Pure: `oldest holder: slot-1 pid 123 up 95m (cmd)` for the longest-running holder, '' when none. */
export function oldestHolderLine(h: readonly { name: string; pid: number; startedAt: number; cmd: string }[], nowMs: number): string {
  const o = [...h].sort((a, b) => a.startedAt - b.startedAt)[0];
  return o ? `cpu-slot: oldest holder: ${o.name} pid ${String(o.pid)} up ${String(Math.round(Math.max(0, nowMs - o.startedAt) / 60_000))}m (${o.cmd.slice(0, 80)})` : '';
}

function holderList(w: SlotWait): { name: string; pid: number; startedAt: number; cmd: string }[] {
  const names = [...Array.from({ length: w.slots }, (_, i) => `cpu-slot-${String(i + 1)}`), RESERVED_SLOT];
  const hs: { name: string; pid: number; startedAt: number; cmd: string }[] = [];
  for (const name of names) {
    const o = lockHolder({ root: w.root }, name);
    if (o && alive(o.pid)) hs.push({ name, pid: o.pid, startedAt: o.startedAt, cmd: o.cmd });
  }
  return hs;
}

/** True for long balance/sim runs (TTE_CPU_SLOT_LONG=1 or a balance:* / sim:match command): they leave one slot for short gates. */
export function isLongJob(cmd: readonly string[], env: Env): boolean {
  return env['TTE_CPU_SLOT_LONG'] === '1' || /\b(balance:\w+|sim:match|balance-compare|balance-record)\b/.test(cmd.join(' '));
}

/** Hard deadline of a slot lease: past startedAt + this it is reclaimed even from a live holder. */
export const SLOT_MAX_AGE_MS = 4 * 3600_000;

/** Waits for a free slot and a calm machine; returns the lock name taken, or undefined on timeout. */
export async function acquireSlot(w: SlotWait, cmd: string): Promise<string | undefined> {
  const opts = { root: w.root, maxAgeMs: SLOT_MAX_AGE_MS, clock: { now: w.now, isAlive: pidAlive }, log: w.reclaimLog };
  const start = w.now();
  sweepStaleTickets(w.root, alive);
  const ticket = `cpu-wait-${String(process.pid)}`;
  let ticketed = false;
  const highTicket = `${HIGH_PREFIX}${String(process.pid)}`;
  if (w.priority === 'high') acquireLock(opts, highTicket, makeOwner(cmd, start));
  let lastLog = -Infinity;
  let slept = false;
  try {
    for (;;) {
      if (w.skipLoadWait) {
        const load = w.load();
        if (shouldWaitForLoad(load, w.cap)) { w.onLoadRefusal?.(load, slept ? w.now() - start : 0); return undefined; }
      }
      const deferring = (w.priority === 'high' || !w.queue) && shouldDefer({ pid: process.pid, at: start, high: w.priority === 'high' }, highWaiters(w.root, process.pid), w.now() - start);
      if (!deferring && !shouldWaitForLoad(w.load(), w.cap)) {
        for (let i = 1; i <= (w.long ? Math.max(1, w.slots - 1) : w.slots); i++) {
          const name = `cpu-slot-${String(i)}`;
          if (acquireLock(opts, name, makeOwner(cmd, w.now()))) return name;
        }
        if (w.queue && acquireLock(opts, RESERVED_SLOT, makeOwner(cmd, w.now()))) return RESERVED_SLOT;
      }
      const why = w.cancel?.();
      if (why) { w.onCancel?.(why); return CANCELLED; }
      if (decideWait(w.load(), w.cap, w.now() - start, w.loadTimeoutMs ?? CPU_LOAD_WAIT_MS, w.timeoutMs) === 'run-manual-fallback') return undefined;
      if (w.log) {
        if (!ticketed) ticketed = acquireLock(opts, ticket, makeOwner(cmd, start));
        if (w.now() - lastLog >= (w.logEveryMs ?? WAIT_LOG_MS)) {
          lastLog = w.now();
          const q = queuePosition(w.root, process.pid);
          const hs = holderList(w);
          const oldest = oldestHolderLine(hs, w.now());
          w.log(waitMessage(q.pos, q.total, w.now() - start, w.load(), w.cap, formatHolders(hs, w.now())) + (oldest ? '\n' + oldest : ''));
        }
      }
      await w.sleep(w.pollMs);
      slept = true;
    }
  } finally {
    if (ticketed) releaseLock(opts, ticket);
    if (w.priority === 'high') releaseLock(opts, highTicket);
  }
}

function run(cmd: readonly string[], env: Env): Promise<number> {
  return new Promise((resolve) => {
    const child = spawn(cmd[0] ?? '', cmd.slice(1), { stdio: 'inherit', env: env as NodeJS.ProcessEnv });
    for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(s, () => child.kill(s));
    child.on('error', () => { resolve(127); });
    child.on('close', (code, sig) => { resolve(code ?? (sig ? 128 : 1)); });
  });
}

export async function main(argv: readonly string[], env: Env = process.env): Promise<number> {
  const cmd = parseCommand(argv);
  if (cmd.length === 0) {
    process.stderr.write('usage: tsx tools/ci/cpu-slot.ts -- <cmd...>\n');
    return 2;
  }
  if (isPassthrough(env) || isPcOnlyCheckBuilder(cmd)) return run(cmd, env);
  if (env['TTE_CPU_SLOT_NO_DOCS_ONLY'] !== '1') {
    const d = await import('./gate-docs-only');
    if (d.wantsDocsOnlyPath(cmd, process.cwd())) {
      process.stderr.write(d.DOCS_ONLY_REASON + '\n');
      return run(cmd, { ...env, [d.DOCS_ONLY_ENV]: '1' });
    }
  }
  let root = env['TTE_CPU_LOCK_ROOT'];
  if (!root) {
    const g = spawnSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' });
    root = join(g.status === 0 ? g.stdout.trim() : process.cwd(), 'tte-cpu-slots');
  }
  mkdirSync(root, { recursive: true });
  // gate:fast dedupe (gate-fast-dedupe.ts): reuse a green or in-flight identical run before taking a slot.
  const dd = await (await import('./gate-fast-dedupe')).dedupeFast(cmd, root, env, (m) => process.stderr.write(m + '\n'));
  if (dd?.kind === 'hit') return 0;
  try {
    return await withSlot(cmd, env, root);
  } finally {
    dd?.release();
  }
}

/** Real cpu-slot reclaim log: `<root>/cpu-slot-lease.log` (timestamped) plus stderr. */
const LEASE_LOG = 'cpu-slot-lease.log';
function reclaimLogger(root: string, line: string): void {
  process.stderr.write(`cpu-slot: ${line}\n`);
  try { appendFileSync(join(root, LEASE_LOG), `${new Date().toISOString()} ${line}\n`); } catch { /* log only */ }
}

/** Poll, slot-timeout and load-timeout ms from env; NaN, empty, zero or negative values fall back to the defaults. */
export function slotWaitMs(env: Env, cmd: readonly string[], cwd: string): { pollMs: number; timeoutMs: number; loadTimeoutMs: number } {
  return {
    pollMs: positiveMs(env['TTE_CPU_SLOT_POLL_MS'], CPU_POLL_MS),
    timeoutMs: positiveMs(env['TTE_CPU_SLOT_TIMEOUT_MS'], CPU_WAIT_TIMEOUT_MS),
    loadTimeoutMs: positiveMs(env['TTE_CPU_LOAD_TIMEOUT_MS'], loadWaitMs(cmd, cwd, env)),
  };
}

async function withSlot(cmd: readonly string[], env: Env, root: string): Promise<number> {
  let queued = true;
  const onTerm = (sig: NodeJS.Signals): void => { if (queued) { process.stderr.write(STILL_QUEUED_LINE + '\n'); process.exit(sig === 'SIGHUP' ? 129 : 143); } };
  for (const s of ['SIGTERM', 'SIGHUP'] as const) process.once(s, onTerm);
  const cap = loadCapOf(env, cpus().length);
  let refusal: string | undefined;
  const name = await acquireSlot({
    root, slots: slotCount(env, loadavg()[0]), cap, queue: env['TTE_CPU_SLOT_QUEUE'] === '1', long: isLongJob(cmd, env), priority: env['TTE_CPU_SLOT_PRIORITY'] === 'high' ? 'high' : undefined, load: () => loadavg()[0] ?? 0, now: Date.now,
    ...slotWaitMs(env, cmd, process.cwd()),
    skipLoadWait: !loadWaitDefault(cmd, process.cwd(), env),
    onLoadRefusal: (load, waitedMs) => { refusal = loadRefusalLine(load, cap, waitedMs); },
    sleep,
    log: (m) => process.stderr.write(m + '\n'),
    reclaimLog: (m) => reclaimLogger(root, m),
    cancel: env['TTE_CPU_SLOT_NO_CANCEL'] === '1' ? undefined : (await import('./cpu-slot-cancel')).makeCancelProbe(process.cwd(), env['TTE_CPU_SLOT_QUEUE'] === '1'),
    onCancel: (m) => process.stderr.write(`cpu-slot: cancelled, ${m}; gate not run\n`),
  }, cmd.join(' '));
  queued = false;
  for (const s of ['SIGTERM', 'SIGHUP'] as const) process.removeListener(s, onTerm);
  if (name === CANCELLED) return EXIT_CPU_SLOT_CANCELLED;
  if (!name) {
    // Timeout or load refusal: the wrapped command did NOT run and nothing else runs in its place (no fallback checks); never read this as a pass.
    process.stderr.write((refusal ?? timeoutLine(slotWaitMs(env, cmd, process.cwd()).timeoutMs)) + '\n');
    return EXIT_CPU_SLOT_TIMEOUT;
  }
  const rel = (): void => { releaseLock({ root }, name); };
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.once(s, () => { rel(); process.exit(128); });
  try {
    return await run(cmd, { ...env, TTE_CPU_SLOT_HELD: '1', [SLOT_ENV.name]: name, [SLOT_ENV.root]: root, [SLOT_ENV.pid]: String(process.pid) });
  } finally {
    rel();
  }
}

// No top-level await: main() dynamically imports modules, and any of them that (transitively) imports this file would wait on
// its evaluation forever, so node exits 13 (unsettled top-level await) with the gate never run.
if (process.argv[1]?.endsWith('cpu-slot.ts')) void main(process.argv.slice(2)).then((c) => process.exit(c));

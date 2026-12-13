/**
 * Browser-slot wrapper: `tsx tools/ci/browser-slot.ts -- <cmd...>` (the pnpm e2e/visual/soak scripts use it).
 * Limits load on a shared machine: one browser job per checkout (a lock in the git dir), at most TTE_BROWSER_SLOTS
 * (default 2) browser jobs across all worktrees (mkdir slots in the git common dir), and a free per-checkout port
 * exported as E2E_PORT (an explicit E2E_PORT that is held exits 2 naming the holder; a busy default port drifts upward and logs the holder). Nested calls (TTE_BROWSER_SLOT_HELD=1) and CI are pass-through. Headless only.
 * Exit codes: the child's, 75 slot wait timed out, 2 usage error. See docs/TESTING.md.
 */
import { spawn, spawnSync } from 'node:child_process';
import { setPriority } from 'node:os';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { pickPort, portFree, portHolders } from './browser-slot-port';
import { headedFlag, parseCommand, positiveMs } from './browser-slot-args';
import { basename, dirname, join, resolve } from 'node:path';
import { type Lease, acquireLease, releaseLease } from './lease';
import { sleep as realSleep } from '../sleep';
import { defaultE2ePort, parseE2ePort } from './e2e-port';

export { portFree, portHolders, pickPort, parseCommand, headedFlag, positiveMs };

export const EXIT_SLOT_TIMEOUT = 75;
export const EXIT_PORT_BUSY = 2;
export const STALE_AGE_MS = 4 * 3600_000;
export const POLL_MS = 10_000;
export const WAIT_TIMEOUT_MS = 45 * 60_000;

export interface Owner {
  pid: number;
  startedAt: number;
  cwd: string;
  cmd: string;
}

export function pidAlive(pid: number): boolean {
  // kill(0, 0) and kill(-n, 0) address process groups and succeed; only a positive integer names one process.
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM';
  }
}

export function readOwner(dir: string): Owner | undefined {
  try {
    return JSON.parse(readFileSync(join(dir, 'owner.json'), 'utf8')) as Owner;
  } catch {
    return undefined;
  }
}

export interface Clock {
  now(): number;
  isAlive(pid: number): boolean;
}
const realClock: Clock = { now: () => Date.now(), isAlive: pidAlive };

/** True when the slot directory has no live owner or is older than STALE_AGE_MS. */
export function isStale(dir: string, clock: Clock = realClock): boolean {
  const o = readOwner(dir);
  if (!o) {
    // mkdir succeeded but owner.json is not written yet: only stale when the directory itself is old.
    try {
      return clock.now() - statSync(dir).mtimeMs > 60_000;
    } catch {
      return false;
    }
  }
  return !clock.isAlive(o.pid) || clock.now() - o.startedAt > STALE_AGE_MS;
}

/** Leases this process holds, by lease file, so release uses the token-checked path. */
const heldLeases = new Map<string, Lease>();
const leaseOf = (dir: string): { root: string; name: string; file: string } => {
  const root = dirname(dir);
  const name = basename(dir);
  return { root, name, file: join(root, `${name}.lease`) };
};
let reclaimSeq = 0;

/**
 * Atomically takes a lock directory (reclaiming a stale one). Returns false when held by a live owner.
 * Mutual exclusion is a lease file `<dir>.lease` (lease.ts: O_EXCL create, reclaim by atomic rename, hard deadline
 * owner.startedAt + STALE_AGE_MS); the directory with owner.json stays as the mirror that readers use. A stale
 * directory is moved aside by rename before it is deleted, so a fresh lock that slipped in is never removed.
 */
export function tryAcquire(dir: string, owner: Owner, clock: Clock = realClock, log?: (line: string) => void): boolean {
  const { root, name, file } = leaseOf(dir);
  if (existsSync(dir)) {
    if (!isStale(dir, clock)) return false;
    const away = `${dir}.reclaim-${String(process.pid)}-${String(Date.now())}-${String(reclaimSeq++)}`;
    try { renameSync(dir, away); } catch { /* gone already */ }
    if (existsSync(away)) {
      if (isStale(away, clock)) rmSync(away, { recursive: true, force: true });
      else {
        try { renameSync(away, dir); } catch { rmSync(away, { recursive: true, force: true }); }
        return false;
      }
    }
    if (existsSync(dir)) return false;
  }
  const got = acquireLease(root, name, {
    ttlHard: Math.max(1, owner.startedAt + STALE_AGE_MS - clock.now()),
    heartbeatMs: STALE_AGE_MS, // the deadline trips first; callers never heartbeat
    now: () => clock.now(),
    pid: owner.pid,
    pidAlive: (pid) => clock.isAlive(pid),
    log,
  });
  if (!got) return false;
  try {
    mkdirSync(dir);
    writeFileSync(join(dir, 'owner.json'), JSON.stringify(owner));
  } catch (e) {
    releaseLease(got.lease);
    if ((e as NodeJS.ErrnoException).code === 'EEXIST') return false;
    throw e;
  }
  heldLeases.set(file, got.lease);
  return true;
}

export function release(dir: string, pid: number = process.pid): void {
  if (readOwner(dir)?.pid !== pid) return;
  rmSync(dir, { recursive: true, force: true });
  const { file } = leaseOf(dir);
  const mine = heldLeases.get(file);
  heldLeases.delete(file);
  if (mine) {
    releaseLease(mine);
    return;
  }
  try { // lease taken by another process: remove it only when it names this pid
    if ((JSON.parse(readFileSync(file, 'utf8')) as { pid?: number }).pid === pid) unlinkSync(file);
  } catch { /* no lease (legacy dir) or already gone */ }
}

export interface WaitOptions {
  pollMs?: number;
  timeoutMs?: number;
  clock?: Clock;
  sleep?: (ms: number) => Promise<void>;
  log?: (msg: string) => void;
}

/** Waits for one of `dirs` (tried in order). Returns the taken dir, or undefined on timeout. */
export async function acquireAny(dirs: readonly string[], owner: Owner, opts: WaitOptions = {}): Promise<string | undefined> {
  const clock = opts.clock ?? realClock;
  const sleep = opts.sleep ?? realSleep;
  const pollMs = opts.pollMs ?? POLL_MS;
  const timeoutMs = opts.timeoutMs ?? WAIT_TIMEOUT_MS;
  const start = clock.now();
  let lastLog = start;
  let first = true;
  for (;;) {
    for (const d of dirs) if (tryAcquire(d, owner, clock, opts.log)) return d;
    const t = clock.now();
    if (first || t - lastLog >= 60_000) {
      first = false;
      const h = dirs.map((d) => readOwner(d)).find((o) => o);
      opts.log?.(`browser-slot: waiting${h ? ` (held by pid ${String(h.pid)} in ${h.cwd}: ${h.cmd})` : ''}`);
      lastLog = t;
    }
    if (t - start >= timeoutMs) return undefined;
    await sleep(pollMs);
  }
}

function gitDir(cwd: string, flag: '--git-dir' | '--git-common-dir'): string {
  const r = spawnSync('git', ['rev-parse', '--path-format=absolute', flag], { cwd, encoding: 'utf8' });
  const out = r.stdout.trim();
  if (r.status !== 0 || !out) throw new Error(`browser-slot: not a git checkout (${cwd})`);
  return resolve(cwd, out);
}

function runChild(cmd: readonly string[], env: NodeJS.ProcessEnv): Promise<number> {
  return new Promise((res) => {
    // Lowest CPU priority (nice 19): browser jobs must never starve the owner's interactive work; children inherit it.
    try {
      setPriority(0, 19);
    } catch {
      // best effort
    }
    const child = spawn(cmd[0] as string, cmd.slice(1), { stdio: 'inherit', env });
    const fwd = (sig: NodeJS.Signals) => () => child.kill(sig);
    const handlers = (['SIGINT', 'SIGTERM', 'SIGHUP'] as const).map((s) => [s, fwd(s)] as const);
    for (const [s, h] of handlers) process.on(s, h);
    const done = (code: number): void => {
      for (const [s, h] of handlers) process.off(s, h);
      res(code);
    };
    child.on('error', (e) => {
      process.stderr.write(`browser-slot: cannot run ${cmd[0] as string}: ${e.message}\n`);
      done(127);
    });
    child.on('close', (code, sig) => {
      done(code ?? (sig ? 128 + (({ SIGINT: 2, SIGHUP: 1, SIGTERM: 15 } as Record<string, number>)[sig] ?? 0) : 1));
    });
  });
}

/** Slot count from TTE_BROWSER_SLOTS: plain digits 1..8, anything else (hex, decimals, Infinity, huge, 0) -> 2. */
export function browserSlotCount(env: NodeJS.ProcessEnv): number {
  const raw = env['TTE_BROWSER_SLOTS'];
  if (raw === undefined || !/^\d+$/.test(raw)) return 2;
  const n = Number(raw);
  return n >= 1 && n <= 8 ? n : 2;
}

export async function main(argv: readonly string[], env: NodeJS.ProcessEnv = process.env): Promise<number> {
  const cmd = parseCommand(argv);
  if (cmd.length === 0) {
    process.stderr.write('usage: tsx tools/ci/browser-slot.ts -- <cmd...>\n');
    return 2;
  }
  const bad = headedFlag(cmd, env);
  if (bad) {
    process.stderr.write(`browser-slot: ${bad} refused (headless only; set TTE_ALLOW_HEADED=1 to override)\n`);
    return 2;
  }
  if (env['CI'] || env['TTE_BROWSER_SLOT_HELD'] === '1') return runChild(cmd, env);

  let explicitPort: number | undefined;
  try {
    if (env['E2E_PORT']) explicitPort = parseE2ePort(env['E2E_PORT']);
  } catch (e) {
    process.stderr.write(`browser-slot: ${e instanceof Error ? e.message : String(e)}\n`);
    return 2;
  }

  const cwd = process.cwd();
  const owner: Owner = { pid: process.pid, startedAt: Date.now(), cwd, cmd: cmd.join(' ').slice(0, 200) };
  const timeoutMs = positiveMs(env['TTE_BROWSER_SLOT_TIMEOUT_MS'], WAIT_TIMEOUT_MS);
  const pollMs = positiveMs(env['TTE_BROWSER_SLOT_POLL_MS'], POLL_MS);
  const log = (m: string): void => void process.stderr.write(`${m}\n`);
  const n = browserSlotCount(env);

  // TTE_BROWSER_LOCK_ROOT relocates all locks (tests only).
  const lockRoot = env['TTE_BROWSER_LOCK_ROOT'];
  const checkoutLock = join(lockRoot ?? gitDir(cwd, '--git-dir'), 'tte-e2e.lock');
  const slotRoot = join(lockRoot ?? gitDir(cwd, '--git-common-dir'), 'tte-locks');
  mkdirSync(slotRoot, { recursive: true });
  const held: string[] = [];
  const releaseAll = (): void => {
    for (const d of held.splice(0)) release(d);
  };
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
    // Before the child exists a signal just releases and exits; afterwards runChild forwards it and finally releases.
    process.once(s, () => {
      releaseAll();
      process.exit(128 + ({ SIGINT: 2, SIGHUP: 1, SIGTERM: 15 } as const)[s]);
    });
  }
  try {
    const mine = await acquireAny([checkoutLock], owner, { pollMs, timeoutMs, log });
    if (!mine) return EXIT_SLOT_TIMEOUT;
    held.push(mine);
    const slots = Array.from({ length: n }, (_, i) => join(slotRoot, `browser-slot-${String(i + 1)}`));
    const slot = await acquireAny(slots, owner, { pollMs, timeoutMs, log });
    if (!slot) return EXIT_SLOT_TIMEOUT;
    held.push(slot);

    const wanted = explicitPort ?? defaultE2ePort(cwd);
    const explicit = explicitPort !== undefined;
    if (explicit && !(await portFree(wanted))) {
      // An explicit E2E_PORT is a request for exactly that port: fail early, naming the holder, instead of drifting.
      log(`browser-slot: E2E_PORT ${String(wanted)} is already in use by ${portHolders(wanted)}; free it or pick another port`);
      return EXIT_PORT_BUSY;
    }
    const port = await pickPort(wanted);
    if (port === undefined) {
      log(`browser-slot: no free port from ${String(wanted)}`);
      return 2;
    }
    if (port !== wanted) log(`browser-slot: checkout port ${String(wanted)} is held by ${portHolders(wanted)}; using ${String(port)}`);
    // From here runChild forwards signals to the child and `finally` releases the locks.
    process.removeAllListeners('SIGINT');
    process.removeAllListeners('SIGTERM');
    process.removeAllListeners('SIGHUP');
    return await runChild(cmd, { ...env, TTE_BROWSER_SLOT_HELD: '1', E2E_PORT: String(port) });
  } finally {
    releaseAll();
  }
}

if (process.argv[1] && resolve(process.argv[1]).endsWith('browser-slot.ts')) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (e: unknown) => {
      process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`);
      process.exit(2);
    },
  );
}

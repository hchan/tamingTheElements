import { existsSync, mkdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LOCK_STALE_MS } from '../../tools/ci/nightly-fix-logic-schedule';
import { acquireLock, leaseLogPath, lockPath, releaseLock } from '../../tools/ci/nightly-fix-state';
import type { FixDeps } from '../../tools/ci/nightly-fix-types';
import { LOCK_DEAD_MARGIN_MS, lockBody, lockDead, parseLockPid } from '../../tools/ci/nightly-lock';

const HOUR = 3600_000;
// Local-time instants: the hard stop in nightly-lock.ts is a local hour.
const at = (h: number, m = 0): Date => new Date(2026, 5, 10, h, m, 0, 0);
const gone = (): boolean => false;
const alive = (): boolean => true;

describe('nightly-lock pure helpers', () => {
  it('lockBody and parseLockPid round-trip the pid', () => {
    const body = lockBody(at(2), 4242);
    expect(body).toBe(`${at(2).toISOString()}\npid 4242\n`);
    expect(parseLockPid(body)).toBe(4242);
  });

  it('parseLockPid returns undefined without a numeric pid line', () => {
    expect(parseLockPid('2026-06-10T00:00:00.000Z\n')).toBeUndefined();
    expect(parseLockPid('pid abc')).toBeUndefined();
  });

  it('a live holder inside the run window is not dead', () => {
    const s = at(2).getTime();
    expect(lockDead({ startedMs: s, nowMs: s + HOUR, pid: 7, isAlive: alive })).toBe(false);
  });

  it('a holder whose pid is gone is dead at once', () => {
    const s = at(2).getTime();
    expect(lockDead({ startedMs: s, nowMs: s + 1000, pid: 99, isAlive: gone })).toBe(true);
  });

  it('a lock without a pid is judged by age only', () => {
    const s = at(2).getTime();
    expect(lockDead({ startedMs: s, nowMs: s + HOUR, isAlive: gone })).toBe(false);
    expect(lockDead({ startedMs: s, nowMs: at(7, 30).getTime() + 1, isAlive: gone })).toBe(true);
  });

  it('a live holder past the 07:00 hard stop plus margin is dead, not before', () => {
    const s = at(2).getTime();
    const stop = at(7).getTime();
    expect(lockDead({ startedMs: s, nowMs: stop + LOCK_DEAD_MARGIN_MS - 1, pid: 7, isAlive: alive })).toBe(false);
    expect(lockDead({ startedMs: s, nowMs: stop + LOCK_DEAD_MARGIN_MS, pid: 7, isAlive: alive })).toBe(true);
  });

  it('the hard stop follows the injected OS offset (+60 min vs Node)', () => {
    // Node-local 05:00 is OS 06:00: the OS 07:00 stop is Node 06:00, not Node 07:00.
    const s = at(5).getTime();
    const stop = at(6).getTime();
    expect(lockDead({ startedMs: s, nowMs: stop + LOCK_DEAD_MARGIN_MS - 1, pid: 7, isAlive: alive, localOffsetMin: 60 })).toBe(false);
    expect(lockDead({ startedMs: s, nowMs: stop + LOCK_DEAD_MARGIN_MS, pid: 7, isAlive: alive, localOffsetMin: 60 })).toBe(true);
  });

  it('a daytime run has its 22:00 stop', () => {
    const s = at(11).getTime();
    const stop = at(22).getTime();
    expect(lockDead({ startedMs: s, nowMs: stop + LOCK_DEAD_MARGIN_MS - 1, pid: 7, isAlive: alive })).toBe(false);
    expect(lockDead({ startedMs: s, nowMs: stop + LOCK_DEAD_MARGIN_MS, pid: 7, isAlive: alive })).toBe(true);
  });

  it('a run begun after 22:00 stops at 07:00 the next morning, plus the margin', () => {
    const s = at(23).getTime();
    const stop = new Date(2026, 5, 11, 7, 0, 0, 0).getTime();
    expect(lockDead({ startedMs: s, nowMs: stop + LOCK_DEAD_MARGIN_MS - 1, pid: 7, isAlive: alive })).toBe(false);
    expect(lockDead({ startedMs: s, nowMs: stop + LOCK_DEAD_MARGIN_MS, pid: 7, isAlive: alive })).toBe(true);
  });
});

describe('acquireLock (nightly-fix-state) with the lock file', () => {
  const dir = join('.scratch', 'untested-nightly-lock', 'status');
  const deps = (now: Date): FixDeps => ({ statusDir: dir, now: () => now }) as unknown as FixDeps;
  const lock = (): string => lockPath(dir);
  const writeLock = (body: string, mtime: Date): void => {
    mkdirSync(dir, { recursive: true });
    writeFileSync(lock(), body);
    utimesSync(lock(), mtime, mtime);
  };
  beforeEach(() => { rmSync(dir, { recursive: true, force: true }); });
  afterEach(() => { rmSync(join('.scratch', 'untested-nightly-lock'), { recursive: true, force: true }); });

  it('acquires a free lock and writes this pid', () => {
    expect(acquireLock(deps(at(2)))).toBe(true);
    expect(parseLockPid(readFileSync(lock(), 'utf8'))).toBe(process.pid);
  });

  it('a second acquire is refused while this (live) process holds it', () => {
    expect(acquireLock(deps(at(2)))).toBe(true);
    expect(acquireLock(deps(at(3)))).toBe(false);
    expect(parseLockPid(readFileSync(lock(), 'utf8'))).toBe(process.pid);
  });

  it('after releaseLock the lock can be taken again with no orphan log line and no leftover lease', () => {
    expect(acquireLock(deps(at(2)))).toBe(true);
    releaseLock(deps(at(2)));
    expect(existsSync(lock())).toBe(false);
    expect(existsSync(join(dir, 'nightly-fix.lease'))).toBe(false);
    expect(acquireLock(deps(at(3)))).toBe(true);
    expect(existsSync(leaseLogPath(dir)) ? readFileSync(leaseLogPath(dir), 'utf8') : '').not.toMatch(/orphan/);
  });

  it('takes over a lock whose holder pid is gone', () => {
    writeLock(lockBody(at(2), 2_147_483_000), at(2));
    expect(acquireLock(deps(at(3)))).toBe(true);
    expect(parseLockPid(readFileSync(lock(), 'utf8'))).toBe(process.pid);
  });

  it('refuses a live-holder lock (this pid) inside its window', () => {
    writeLock(lockBody(at(2), process.pid), at(2));
    expect(acquireLock(deps(at(4)))).toBe(false);
  });

  it('takes over a stale pidless lock past the 12 h limit, but not a fresh one', () => {
    writeLock('2026-06-09T08:00:00.000Z\n', at(8));
    expect(acquireLock(deps(new Date(at(8).getTime() + LOCK_STALE_MS - 1)))).toBe(false);
    expect(acquireLock(deps(new Date(at(8).getTime() + LOCK_STALE_MS)))).toBe(true);
  });

  it('takes over a live-pid lock past the hard stop plus margin', () => {
    writeLock(lockBody(at(2), process.pid), at(2));
    expect(acquireLock(deps(new Date(at(7).getTime() + LOCK_DEAD_MARGIN_MS)))).toBe(true);
  });

  it('mirror file and lease are both written, and a dead-pid lease with no mirror is reclaimed with a logged reason', () => {
    expect(acquireLock(deps(at(2)))).toBe(true);
    expect(existsSync(join(dir, 'nightly-fix.lease'))).toBe(true);
    rmSync(lock());
    writeFileSync(join(dir, 'nightly-fix.lease'), JSON.stringify({ name: 'nightly-fix', pid: 2_147_483_000, token: 'x', heartbeatAt: 0, deadlineAt: 9e15, heartbeatMs: 1 }));
    utimesSync(join(dir, 'nightly-fix.lease'), at(1), at(1));
    expect(acquireLock(deps(at(3)))).toBe(true);
    expect(parseLockPid(readFileSync(lock(), 'utf8'))).toBe(process.pid);
    expect(readFileSync(leaseLogPath(dir), 'utf8')).toMatch(/reclaimed from pid 2147483000: holder pid 2147483000 is dead/);
  });

  it('a dead mirror file takeover is logged', () => {
    writeLock(lockBody(at(2), 2_147_483_000), at(2));
    expect(acquireLock(deps(at(3)))).toBe(true);
    expect(readFileSync(leaseLogPath(dir), 'utf8')).toMatch(/reclaimed a dead lock file/);
  });

  it('a live holder (lease and mirror) is refused and nothing is logged', () => {
    expect(acquireLock(deps(at(2)))).toBe(true);
    expect(acquireLock(deps(at(2)))).toBe(false);
    expect(existsSync(leaseLogPath(dir))).toBe(false);
  });
});

import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
const scratchRoot = (): string => { mkdirSync(resolve('.scratch'), { recursive: true }); return resolve('.scratch'); };
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Clock, Owner } from '../../tools/ci/browser-slot';
import { acquireLock, lockHolder, lockPath, makeOwner, releaseLock } from '../../tools/ci/gate-locks';

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(scratchRoot(), 'gate-locks-'));
});
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

const T0 = 1_000_000_000;
const clockAt = (now: number, alive: (pid: number) => boolean = () => true): Clock => ({ now: () => now, isAlive: alive });
const owner = (pid: number, startedAt = T0): Owner => ({ pid, startedAt, cwd: '/x', cmd: 'c' });

describe('gate-locks', () => {
  it('acquires, then refuses a second holder, then releases', () => {
    const opts = { root, clock: clockAt(T0) };
    expect(acquireLock(opts, 'merge', owner(111))).toBe(true);
    expect(acquireLock(opts, 'merge', owner(222))).toBe(false);
    expect(lockHolder(opts, 'merge')?.pid).toBe(111);
    releaseLock(opts, 'merge', 222);
    expect(lockHolder(opts, 'merge')?.pid).toBe(111);
    releaseLock(opts, 'merge', 111);
    expect(acquireLock(opts, 'merge', owner(222))).toBe(true);
  });

  it('reclaims a lock whose pid is dead', () => {
    const opts = { root, clock: clockAt(T0 + 1000, (pid) => pid !== 111) };
    expect(acquireLock(opts, 'cpu', owner(111))).toBe(true);
    expect(acquireLock(opts, 'cpu', owner(222))).toBe(true);
    expect(lockHolder(opts, 'cpu')?.pid).toBe(222);
  });

  it('reclaims a live-pid lock older than maxAgeMs but not a younger one', () => {
    const young = { root, clock: clockAt(T0 + 29 * 60_000), maxAgeMs: 30 * 60_000 };
    expect(acquireLock(young, 'm', owner(111))).toBe(true);
    expect(acquireLock(young, 'm', owner(222))).toBe(false);
    const old = { root, clock: clockAt(T0 + 31 * 60_000), maxAgeMs: 30 * 60_000 };
    expect(acquireLock(old, 'm', owner(222, T0 + 31 * 60_000))).toBe(true);
    expect(lockHolder(old, 'm')?.pid).toBe(222);
  });

  it('keeps a fresh lock that appears between the stale read and the reclaim', () => {
    const dir = lockPath(root, 'race');
    let swapped = false;
    const clock: Clock = {
      now: () => T0 + 1000,
      isAlive: (pid) => {
        if (pid === 111 && !swapped) {
          swapped = true; // another claimer reclaims and takes the lock right after our stale read
          rmSync(dir, { recursive: true, force: true });
          mkdirSync(dir);
          writeFileSync(join(dir, 'owner.json'), JSON.stringify(owner(333, T0 + 1000)));
        }
        return pid !== 111;
      },
    };
    const opts = { root, clock };
    mkdirSync(dir);
    writeFileSync(join(dir, 'owner.json'), JSON.stringify(owner(111)));
    expect(acquireLock(opts, 'race', owner(222, T0 + 1000))).toBe(false);
    expect(lockHolder(opts, 'race')?.pid).toBe(333);
  });

  it('keeps names independent and rejects path-like names', () => {
    const opts = { root, clock: clockAt(T0) };
    expect(acquireLock(opts, 'a', owner(1))).toBe(true);
    expect(acquireLock(opts, 'b', owner(2))).toBe(true);
    expect(() => lockPath(root, '../evil')).toThrow();
  });

  it('treats an ownerless fresh directory as held', () => {
    mkdirSync(lockPath(root, 'x'));
    expect(acquireLock({ root }, 'x', makeOwner('t'))).toBe(false);
    writeFileSync(join(root, 'unrelated'), '');
  });

  it('is backed by a lease file that blocks while the dir mirror is absent, and is removed on release', () => {
    const opts = { root, clock: clockAt(T0) };
    expect(acquireLock(opts, 'lz', owner(111))).toBe(true);
    const leaseFile = join(root, 'lz.lease');
    expect(JSON.parse(readFileSync(leaseFile, 'utf8')) as { pid: number }).toMatchObject({ pid: 111, name: 'lz' });
    rmSync(lockPath(root, 'lz'), { recursive: true }); // mirror gone, lease still live
    expect(acquireLock(opts, 'lz', owner(222))).toBe(false);
    mkdirSync(lockPath(root, 'lz'));
    writeFileSync(join(lockPath(root, 'lz'), 'owner.json'), JSON.stringify(owner(111)));
    releaseLock(opts, 'lz', 111);
    expect(existsSync(leaseFile)).toBe(false);
    expect(acquireLock(opts, 'lz', owner(222))).toBe(true);
  });

  it('logs the lease reclaim of a dead holder', () => {
    const lines: string[] = [];
    const opts = { root, clock: clockAt(T0, (pid) => pid !== 111), log: (l: string) => lines.push(l) };
    expect(acquireLock({ root, clock: clockAt(T0) }, 'lg', owner(111))).toBe(true);
    rmSync(lockPath(root, 'lg'), { recursive: true });
    expect(acquireLock(opts, 'lg', owner(222))).toBe(true);
    expect(lines.join('\n')).toContain('pid 111 is dead');
  });

  it('works with the real clock and this process as owner', () => {
    expect(acquireLock({ root }, 'real', makeOwner('t'))).toBe(true);
    expect(acquireLock({ root }, 'real', makeOwner('t2'))).toBe(false);
    releaseLock({ root }, 'real');
    expect(lockHolder({ root }, 'real')).toBeUndefined();
  });
});

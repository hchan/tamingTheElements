import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mergeLockLog, MERGE_LEASE_LOG } from '../../tools/ci/nightly-fix-land';
import { afterEach, describe, expect, it } from 'vitest';
import { acquireLock, DEFAULT_MAX_AGE_MS, makeOwner } from '../../tools/ci/gate-locks';
import { lockedMessage, lockRootFor, MERGE_LOCK, MERGE_LOCK_MAX_AGE_MS, riskLaneLine, withMergeLock } from '../../tools/ci/merge-queue-pure';

const dirs: string[] = [];
const root = (): string => {
  const d = mkdtempSync(join(tmpdir(), 'tte-mq-'));
  dirs.push(d);
  const r = lockRootFor(d);
  mkdirSync(r, { recursive: true });
  return r;
};
afterEach(() => { dirs.splice(0).forEach((d) => { rmSync(d, { recursive: true, force: true }); }); });

describe('merge lock', () => {
  it('refuses a second concurrent merge with a clear message', () => {
    const opts = { root: root() };
    const r = withMergeLock(opts, 'outer', () => withMergeLock(opts, 'inner', () => 'ran'));
    expect(r.locked).toBe(false);
    const inner = (r as { value: ReturnType<typeof withMergeLock<string>> }).value;
    expect(inner.locked).toBe(true);
    expect((inner as { message: string }).message).toMatch(/merge lock held by pid \d+ \(outer\).*refused/);
  });
  it('releases on success and when fn throws', () => {
    const opts = { root: root() };
    expect(() => withMergeLock(opts, 'x', () => { throw new Error('boom'); })).toThrow('boom');
    expect(withMergeLock(opts, 'y', () => 1)).toEqual({ locked: false, value: 1 });
  });
  it('reclaims a lock older than 30 min and one with a dead pid', () => {
    const opts = { root: root() };
    expect(acquireLock({ ...opts, clock: { now: () => 0, isAlive: () => true } }, MERGE_LOCK, makeOwner('old', 0))).toBe(true);
    expect(withMergeLock(opts, 'new', () => 1).locked).toBe(false);
    const o2 = { root: root() };
    expect(acquireLock(o2, MERGE_LOCK, { ...makeOwner('dead'), pid: 2 ** 22 + 12345 })).toBe(true);
    expect(withMergeLock(o2, 'new', () => 1).locked).toBe(false);
  });
  it('does not reclaim a live-pid lock aged 45 min (a live merge can run longer than 30 min) but does after 4 h', () => {
    const o = root();
    const t0 = 1_000_000;
    expect(acquireLock({ root: o, clock: { now: () => t0, isAlive: () => true } }, MERGE_LOCK, makeOwner('live', t0))).toBe(true);
    const at = (min: number) => ({ root: o, clock: { now: () => t0 + min * 60_000, isAlive: () => true } });
    expect(withMergeLock(at(45), 'second', () => 1).locked).toBe(true);
    expect(withMergeLock(at(MERGE_LOCK_MAX_AGE_MS / 60_000 + 1), 'third', () => 1).locked).toBe(false);
  });
  it('keeps the shared default at 30 min for cpu-slot and friends', () => {
    expect(DEFAULT_MAX_AGE_MS).toBe(30 * 60_000);
  });
  it('words the refusal without a holder', () => {
    expect(lockedMessage(undefined)).toContain('another process');
  });
});

describe('risk lane shadow line', () => {
  it('names the reason for risky and safe diffs', () => {
    expect(riskLaneLine(['src/core/sim.ts'])).toBe('risk lane: risky - sim core (src/core): src/core/sim.ts');
    expect(riskLaneLine(['docs/a.md'])).toBe('risk lane: safe - no risk path touched');
  });
});

describe('merge lock reclaim log', () => {
  it('records one reclaim reason in merge-lease.log for a dead-pid lock', () => {
    const r = root();
    expect(acquireLock({ root: r }, MERGE_LOCK, { ...makeOwner('dead'), pid: 2 ** 22 + 12345 })).toBe(true);
    const reasons: string[] = [];
    const write = mergeLockLog(r);
    const res = withMergeLock({ root: r, log: (m) => { reasons.push(m); write(m); } }, 'new', () => 1);
    expect(res.locked).toBe(false);
    expect(reasons).toHaveLength(1);
    expect(existsSync(join(r, MERGE_LEASE_LOG))).toBe(true);
    expect(readFileSync(join(r, MERGE_LEASE_LOG), 'utf8')).toMatch(/^\d{4}-\d\d-\d\dT\S+ .+\n$/);
  });
  it('both callers pass a log in their lock options', () => {
    const q = readFileSync(join(__dirname, '../../tools/ci/merge-queue.ts'), 'utf8');
    const n = readFileSync(join(__dirname, '../../tools/ci/nightly-fix-land.ts'), 'utf8');
    expect(q).toMatch(/withMergeLockAsync\(\{ root, log: /);
    expect(n).toMatch(/withMergeLock\(\{ root: lockRoot, log: /);
  });
});

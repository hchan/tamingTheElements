import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { acquireLock, makeOwner } from '../../tools/ci/gate-locks';
import { lockedMessage, lockRootFor, MERGE_LOCK, riskLaneLine, withMergeLock } from '../../tools/ci/merge-queue-pure';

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

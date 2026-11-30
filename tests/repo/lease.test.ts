import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { acquireLease, heartbeat, isReclaimable, releaseLease, verifyToken, type LeaseState } from '../../tools/ci/lease';

const base = (o: Partial<LeaseState> = {}): LeaseState => ({ name: 'x', pid: 1, token: 't', heartbeatAt: 1000, deadlineAt: 100000, heartbeatMs: 100, ...o });
const must = <T,>(v: T | null): T => {
  if (v === null) throw new Error('expected a lease');
  return v;
};
const dir = (): string => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  return mkdtempSync(join(process.cwd(), '.scratch', 'lease-'));
};

describe('isReclaimable (pure)', () => {
  it('dead pid', () => { expect(isReclaimable(base(), 1010, () => false)).toMatch(/dead/); });
  it('stale heartbeat (> 3x interval)', () => { expect(isReclaimable(base(), 1301, () => true)).toMatch(/stale/); });
  it('past hard deadline despite fresh heartbeat', () => { expect(isReclaimable(base({ heartbeatAt: 100000 }), 100000, () => true)).toMatch(/deadline/); });
  it('live fresh holder is not reclaimable', () => { expect(isReclaimable(base(), 1300, () => true)).toBeNull(); });
  it('verifyToken', () => {
    expect(verifyToken(base(), 't')).toBe(true);
    expect(verifyToken(base(), 'other')).toBe(false);
    expect(verifyToken(base({ token: '' }), '')).toBe(false);
  });
});

describe('lease files', () => {
  const o = { ttlHard: 100000, heartbeatMs: 100 };
  it('two acquirers race: exactly one wins', () => {
    const d = dir();
    const a = must(acquireLease(d, 'g', { ...o, now: () => 1000, pidAlive: () => true }));
    const b = acquireLease(d, 'g', { ...o, now: () => 1000, pidAlive: () => true });
    expect([a, b].filter(Boolean)).toHaveLength(1);
  });
  it('reclaims a dead holder and logs the reason', () => {
    const d = dir();
    const log: string[] = [];
    expect(acquireLease(d, 'g', { ...o, pid: 111, now: () => 1000 })).not.toBeNull();
    const b = must(acquireLease(d, 'g', { ...o, now: () => 1010, pidAlive: () => false, log: (l) => log.push(l) }));
    expect(b).not.toBeNull();
    expect(log[0]).toMatch(/dead/);
  });
  it('reclaims on stale heartbeat and on deadline; refuses a live fresh holder', () => {
    const d = dir();
    acquireLease(d, 'g', { ...o, now: () => 1000, pidAlive: () => true });
    expect(acquireLease(d, 'g', { ...o, now: () => 1200, pidAlive: () => true })).toBeNull();
    expect(acquireLease(d, 'g', { ...o, now: () => 1400, pidAlive: () => true })).not.toBeNull();
    const d2 = dir();
    const l = must(acquireLease(d2, 'g', { ttlHard: 500, heartbeatMs: 100, now: () => 1000, pidAlive: () => true }));
    heartbeat(l.lease, () => 1450);
    expect(acquireLease(d2, 'g', { ...o, now: () => 1500, pidAlive: () => true })).not.toBeNull();
  });
  it('release with wrong token is refused; right token releases', () => {
    const d = dir();
    const a = must(acquireLease(d, 'g', { ...o, now: () => 1000 }));
    expect(releaseLease({ ...a.lease, state: { ...a.lease.state, token: 'wrong' } })).toBe(false);
    expect(existsSync(a.lease.file)).toBe(true);
    expect(releaseLease(a.lease)).toBe(true);
    expect(existsSync(a.lease.file)).toBe(false);
  });
  it('heartbeat refuses after the lease was taken over', () => {
    const d = dir();
    const a = must(acquireLease(d, 'g', { ...o, now: () => 1000, pidAlive: () => true }));
    const b = must(acquireLease(d, 'g', { ...o, now: () => 5000, pidAlive: () => true }));
    expect(b).not.toBeNull();
    expect(heartbeat(a.lease, () => 5001)).toBe(false);
    expect((JSON.parse(readFileSync(b.lease.file, 'utf8')) as LeaseState).token).toBe(b.token);
  });
  it('unreadable file is treated as held', () => {
    const d = dir();
    writeFileSync(join(d, 'g.lease'), '{');
    expect(acquireLease(d, 'g', o)).toBeNull();
  });
});

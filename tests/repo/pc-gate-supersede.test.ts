import { describe, expect, it } from 'vitest';
import { EMPTY_STATUS, SUPERSEDE_PENDING_MS, STALE_PENDING_MS, decide, expireStale, finish, markUnreachable, submitted, type PcGateStatus } from '../../tools/ci/pc-gate-logic';

const now = new Date(2026, 10, 30, 12, 0);
const ago = (ms: number): number => now.getTime() - ms;
const pending = (sha: string, ageMs: number): PcGateStatus => ({ ...EMPTY_STATUS, sha, state: 'pending', pendingSince: ago(ageMs) });
const input = (status: PcGateStatus) => ({ now, mainSha: 'main', status, nightly: 'idle' as const, optIn: true });

describe('stale pending supersede', () => {
  it('cancels a pending job on an old sha once past the supersede age', () => {
    expect(decide(input(pending('old', SUPERSEDE_PENDING_MS + 60_000))).action).toBe('cancel-stale');
  });
  it('still collects a young job on an old sha', () => {
    expect(decide({ ...input(pending('old', SUPERSEDE_PENDING_MS - 60_000)), nightly: 'pending' }).action).toBe('collect');
  });
  it('still collects an old-ish job on main itself until the 60 min limit', () => {
    expect(decide({ ...input(pending('main', SUPERSEDE_PENDING_MS + 60_000)), nightly: 'pending' }).action).toBe('collect');
    expect(decide({ ...input(pending('main', STALE_PENDING_MS + 60_000)), nightly: 'pending' }).action).toBe('cancel-stale');
  });
  it('after the cancel the next decision submits on main', () => {
    const red: PcGateStatus = { ...EMPTY_STATUS, sha: 'old', state: 'red', redSince: ago(9 * 3_600_000), firstRedSha: 'old', failed: ['lint'], freeze: { on: true, reason: 'red on main' } };
    const expired = expireStale({ ...red, state: 'pending', pendingSince: ago(SUPERSEDE_PENDING_MS + 1) }, now);
    expect(decide(input(expired)).action).toBe('run');
  });
});

describe('first-red freeze', () => {
  const red = finish({ ...EMPTY_STATUS, lastGreenSha: 'g' }, { now, sha: 'old', rc: 1, failed: ['lint'] });
  it('a single-file fresh red freezes and stays frozen while a newer sha is pending', () => {
    expect(red.freeze).toEqual({ on: true, reason: 'red on main' });
    expect(submitted(red, 'main', now).freeze.on).toBe(true);
  });
  it('a not-run (rc 94) or unreachable keeps the freeze', () => {
    const p = submitted(red, 'main', now);
    expect(finish(p, { now, sha: 'main', rc: 94 }).freeze.on).toBe(true);
    expect(markUnreachable(p, now, 'job').freeze.on).toBe(true);
  });
  it('a green verdict clears it', () => {
    expect(finish(submitted(red, 'main', now), { now, sha: 'main', rc: 0 }).freeze.on).toBe(false);
  });
});

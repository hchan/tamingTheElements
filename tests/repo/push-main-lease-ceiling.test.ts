import { describe, expect, it } from 'vitest';
import { MANUAL_HARD_STOP_MS } from '../../tools/ci/push-main';
import { PUSH_LEASE_WAIT_MS } from '../../tools/ci/pusher';

describe('push:main outer ceiling vs pusher lease wait', () => {
  it('pins the two values', () => {
    expect(PUSH_LEASE_WAIT_MS).toBe(12 * 60_000);
    expect(MANUAL_HARD_STOP_MS).toBe(15 * 60_000);
  });
  it('keeps the outer ceiling above the lease wait (pusher takes Math.min of both)', () => {
    expect(MANUAL_HARD_STOP_MS).toBeGreaterThan(PUSH_LEASE_WAIT_MS);
  });
});

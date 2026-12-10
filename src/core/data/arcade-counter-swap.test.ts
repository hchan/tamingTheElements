import { describe, expect, it } from 'vitest';
import { METER_MAX } from './arcade';
import { COUNTER_SWAP_COST, COUNTER_SWAP_ENABLED, counterSwapAllowed } from './arcade-counter-swap';

const ok = { blockStunned: true, meter: COUNTER_SWAP_COST, hasLivingBench: true, tagCooldownReady: true };

describe('counter swap (dark data)', () => {
  it('is off by default', () => {
    expect(COUNTER_SWAP_ENABLED).toBe(false);
  });

  it('has a whole-number cost within the meter', () => {
    expect(Number.isInteger(COUNTER_SWAP_COST)).toBe(true);
    expect(COUNTER_SWAP_COST).toBeGreaterThan(0);
    expect(COUNTER_SWAP_COST).toBeLessThanOrEqual(METER_MAX);
  });

  it('is allowed only while block-stunned with meter and a living bench hero', () => {
    expect(counterSwapAllowed(ok)).toBe(true);
    expect(counterSwapAllowed({ ...ok, blockStunned: false })).toBe(false);
    expect(counterSwapAllowed({ ...ok, meter: COUNTER_SWAP_COST - 1 })).toBe(false);
    expect(counterSwapAllowed({ ...ok, hasLivingBench: false })).toBe(false);
  });

  it('is refused while the tag is on cooldown', () => {
    expect(counterSwapAllowed({ ...ok, tagCooldownReady: false })).toBe(false);
  });
});

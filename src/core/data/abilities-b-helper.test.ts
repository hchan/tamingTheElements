import { describe, expect, it } from 'vitest';
import { abilityDefB } from './abilities-b';
import { TICK_MS } from './types';

const base = { id: 'test-ability', kind: 'melee', sprite: 's', cooldownMs: 1000, maxActive: 1 } as const;

describe('abilityDefB', () => {
  it('converts the cooldown to whole ticks and omits unset optional timings', () => {
    const d = abilityDefB(base);
    expect(d.cooldownTicks).toBe(1000 / TICK_MS);
    expect('durationTicks' in d).toBe(false);
    expect('delayAfterAttackTicks' in d).toBe(false);
    expect('damageIntervalTicks' in d).toBe(false);
  });

  it('derives duration ticks and keeps the ms value', () => {
    const d = abilityDefB({ ...base, durationMs: 500 });
    expect(d.durationMs).toBe(500);
    expect(d.durationTicks).toBe(500 / TICK_MS);
  });

  it('rounds non-tick-aligned delays and intervals up (250 ms -> 13 ticks)', () => {
    const d = abilityDefB({ ...base, delayAfterAttackMs: 250, damageIntervalMs: 250 });
    expect(d.delayAfterAttackTicks).toBe(13);
    expect(d.damageIntervalTicks).toBe(13);
  });

  it('passes extra fields through', () => {
    const d = abilityDefB({ ...base, damage: 7, centred: true });
    expect(d).toMatchObject({ damage: 7, centred: true });
  });
});

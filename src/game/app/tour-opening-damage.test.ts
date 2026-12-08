import { describe, expect, it } from 'vitest';
import { openingDamage, summarize } from '../../../tools/sim/tour-opening-damage';

// Measurement (2026-11-28, SIM_VERSION 97 with the Easy opening grace and the Tour openingRush): bands over seeds 1..8, first 6 s of the fight.
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const run = (player: 'idle' | 'easy-bot', rush: boolean) => summarize(SEEDS.map((s) => openingDamage(s, player, rush)));

describe('Tour stage 1 opening damage to the player (first 6 s, Easy)', () => {
  it('an idle player with the rush stays in the measured band', () => {
    const r = run('idle', true);
    expect(r.max).toBeLessThanOrEqual(80);
    expect(r.mean).toBeGreaterThan(10);
    expect(r.mean).toBeLessThan(40);
  });

  it('a defending Easy bot player takes less on average', () => {
    const r = run('easy-bot', true);
    expect(r.max).toBeLessThanOrEqual(80);
    expect(r.mean).toBeLessThan(25);
  });

  it('is deterministic', () => {
    expect(openingDamage(5, 'idle', true)).toEqual(openingDamage(5, 'idle', true));
  });
});

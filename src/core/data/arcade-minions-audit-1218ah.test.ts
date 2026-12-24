import { describe, expect, it } from 'vitest';
import { MINION_ROWS } from './arcade-minions';

describe('minion rows exact values (audit 1218ah)', () => {
  it('pins the generic chaser row', () => {
    expect(MINION_ROWS[1]).toEqual({ life: 300, cooldown: 600, cap: 2, tithe: 5, stepPx: 3, chase: 1, hp: 40, damage: 8, strikeEvery: 50, steal: 0 });
  });
  it('pins the wispera Mote Swarm row', () => {
    expect(MINION_ROWS[2]).toEqual({ life: 150, cooldown: 650, cap: 1, tithe: 4, stepPx: 8, chase: 1, hp: 10, damage: 1, strikeEvery: 14, steal: 1 });
  });
});

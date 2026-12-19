import { describe, expect, it } from 'vitest';
import { MINION_ROWS, minionUpkeepAt } from './arcade-minions';

describe('minion rows exact values (audit 1218ah)', () => {
  it('pins the generic chaser row', () => {
    expect(MINION_ROWS[1]).toEqual({ life: 300, cooldown: 600, cap: 2, tithe: 5, stepPx: 3, chase: 1, hp: 40, damage: 8, strikeEvery: 50 });
  });
  it('upkeep is 2 per minion only on 50-tick boundaries', () => {
    expect(minionUpkeepAt(2, 50)).toBe(4);
    expect(minionUpkeepAt(1, 100)).toBe(2);
    expect(minionUpkeepAt(2, 49)).toBe(0);
    expect(minionUpkeepAt(2, 0)).toBe(0);
  });
});

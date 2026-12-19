import { describe, expect, it } from 'vitest';
import { ARCHON_SPELLS_ENABLED, FREEZE_RANGE_X, FREEZE_RANGE_Y, freezeInRange, nearestFoeTrap } from './arcade-spells';

describe('arcade-spells (dark data)', () => {
  it('is dark', () => {
    expect(ARCHON_SPELLS_ENABLED).toBe(false);
  });

  it('freezeInRange is inclusive on X', () => {
    expect(freezeInRange(FREEZE_RANGE_X, 0)).toBe(true);
    expect(freezeInRange(FREEZE_RANGE_X + 1, 0)).toBe(false);
    expect(freezeInRange(-FREEZE_RANGE_X, 0)).toBe(true);
    expect(freezeInRange(-FREEZE_RANGE_X - 1, 0)).toBe(false);
  });

  it('freezeInRange is inclusive on Y', () => {
    expect(freezeInRange(0, FREEZE_RANGE_Y)).toBe(true);
    expect(freezeInRange(0, FREEZE_RANGE_Y + 1)).toBe(false);
    expect(freezeInRange(0, -FREEZE_RANGE_Y)).toBe(true);
    expect(freezeInRange(0, -FREEZE_RANGE_Y - 1)).toBe(false);
  });

  it('nearestFoeTrap picks the nearest foe and skips own team', () => {
    const t = [
      { team: 0, x: 1, y: 0 },
      { team: 1, x: 50, y: 0 },
      { team: 1, x: 20, y: 0 },
    ];
    expect(nearestFoeTrap(t, 0, 0, 0)).toBe(2);
  });

  it('nearestFoeTrap ties go to the lowest index', () => {
    const t = [
      { team: 1, x: 10, y: 0 },
      { team: 1, x: -10, y: 0 },
    ];
    expect(nearestFoeTrap(t, 0, 0, 0)).toBe(0);
  });

  it('nearestFoeTrap returns -1 when nothing qualifies', () => {
    expect(nearestFoeTrap([], 0, 0, 0)).toBe(-1);
    expect(nearestFoeTrap([{ team: 0, x: 1, y: 1 }], 0, 0, 0)).toBe(-1);
  });
});

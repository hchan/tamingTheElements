import { describe, expect, it } from 'vitest';
import { EntityFlag } from '@core/index';
import { ACTIONS } from '../assets/sheet-spec';
import {
  AFTER_GAP_PX, CHARGE_MS, DEAD_OR_BENCHED, GUARD_ROW_MS, HURRICANE_REPEAT_MS, KIND_ACTION, LUNGE_HOLD_MS, SUPER_CHARGE_MS,
} from './pose-layer-consts';

describe('pose-layer-consts', () => {
  it('super charge is longer than a normal charge', () => {
    expect(SUPER_CHARGE_MS).toBeGreaterThan(CHARGE_MS);
  });

  it('DEAD_OR_BENCHED is exactly the union of the two flags', () => {
    expect(DEAD_OR_BENCHED & EntityFlag.dead).toBe(EntityFlag.dead);
    expect(DEAD_OR_BENCHED & EntityFlag.benched).toBe(EntityFlag.benched);
    expect(DEAD_OR_BENCHED).toBe(EntityFlag.dead | EntityFlag.benched);
    expect(EntityFlag.dead & EntityFlag.benched).toBe(0);
  });

  it('KIND_ACTION maps every pose kind to a real sheet action, idle first', () => {
    const names = ACTIONS.map(([n]) => n as string);
    expect(KIND_ACTION[0]).toBe('idle');
    expect(KIND_ACTION).toHaveLength(6);
    for (const a of KIND_ACTION) expect(names).toContain(a);
    expect(new Set(KIND_ACTION).size).toBe(KIND_ACTION.length);
  });

  it('timings and gaps are positive integers', () => {
    for (const v of [GUARD_ROW_MS, LUNGE_HOLD_MS, HURRICANE_REPEAT_MS, AFTER_GAP_PX]) {
      expect(Number.isInteger(v)).toBe(true);
    }
    expect([GUARD_ROW_MS, LUNGE_HOLD_MS, HURRICANE_REPEAT_MS, AFTER_GAP_PX]).toEqual([140, 25, 1500, 16]);
  });

  it('a Hurricane repeat window spans more than one 500 ms pulse', () => {
    expect(HURRICANE_REPEAT_MS).toBeGreaterThan(500);
  });
});

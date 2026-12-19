import { describe, expect, it } from 'vitest';
import { arcadeE, arcadeLeft, hazardField, trapField } from './arcade-read';
import { ARCADE_E, ARCADE_WORLD_BASE, HAZARD_BASE, TRAP_STRIDE, TRAP_TABLE, createSimState } from './state';

describe('arcade-read audit', () => {
  it('arcadeE indexes id * ARCADE_E + field and reads 0 out of range', () => {
    const s = createSimState(0, true);
    s.arcade[2 * ARCADE_E + 3] = 77;
    s.arcade[3 * ARCADE_E + 2] = 55;
    expect(arcadeE(s, 2, 3)).toBe(77);
    expect(arcadeE(s, 3, 2)).toBe(55);
    expect(arcadeE(s, 100000, 0)).toBe(0);
  });
  it('arcadeLeft is deadline minus tick, floored at 0, exactly 0 at the deadline', () => {
    const s = createSimState(0, true);
    s.arcade[1 * ARCADE_E + 4] = 10;
    expect(arcadeLeft(s, 1, 4, 3)).toBe(7);
    expect(arcadeLeft(s, 1, 4, 10)).toBe(0);
    expect(arcadeLeft(s, 1, 4, 11)).toBe(0);
  });
  it('trapField and hazardField use their own bases and strides', () => {
    const s = createSimState(0, true);
    s.arcade[ARCADE_WORLD_BASE + TRAP_TABLE + 2 * TRAP_STRIDE + 3] = 41;
    s.arcade[ARCADE_WORLD_BASE + HAZARD_BASE + 2] = 9;
    expect(trapField(s, 2, 3)).toBe(41);
    expect(trapField(s, 3, 2)).toBe(0);
    expect(hazardField(s, 2)).toBe(9);
    expect(hazardField(s, 1)).toBe(0);
    const c = createSimState(0, false);
    expect(trapField(c, 0, 0)).toBe(0);
    expect(hazardField(c, 0)).toBe(0);
  });
});

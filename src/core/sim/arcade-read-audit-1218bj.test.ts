import { describe, expect, it } from 'vitest';
import { arcadeE, arcadeLeft, hazardField, trapField } from './arcade-read';
import { ARCADE_E, ARCADE_WORLD_BASE, HAZARD_BASE, TRAP_STRIDE, TRAP_TABLE, type SimState } from './state';

function fake(len: number): SimState {
  return { arcade: new Int32Array(len) } as unknown as SimState;
}

describe('arcade-read mutation audit (1218bj)', () => {
  it('arcadeE separates neighbouring ids and fields', () => {
    const s = fake(10 * ARCADE_E);
    s.arcade[2 * ARCADE_E + 3] = 11;
    s.arcade[3 * ARCADE_E + 2] = 22;
    s.arcade[2 * ARCADE_E + 4] = 33;
    expect(arcadeE(s, 2, 3)).toBe(11);
    expect(arcadeE(s, 3, 2)).toBe(22);
    expect(arcadeE(s, 2, 4)).toBe(33);
    expect(arcadeE(s, 0, 3)).toBe(0);
  });

  it('arcadeLeft is deadline minus tick and floors at 0', () => {
    const s = fake(10 * ARCADE_E);
    s.arcade[ARCADE_E + 1] = 100;
    expect(arcadeLeft(s, 1, 1, 30)).toBe(70);
    expect(arcadeLeft(s, 1, 1, 99)).toBe(1);
    expect(arcadeLeft(s, 1, 1, 100)).toBe(0);
    expect(arcadeLeft(s, 1, 1, 500)).toBe(0);
    expect(arcadeLeft(s, 1, 2, 5)).toBe(0);
  });

  it('trapField indexes world base + trap table + slot * stride + field', () => {
    const at = (slot: number, f: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE + f;
    const s = fake(at(5, 0));
    s.arcade[at(2, 3)] = 5;
    s.arcade[at(3, 2)] = 6;
    s.arcade[at(2, 4)] = 7;
    expect(trapField(s, 2, 3)).toBe(5);
    expect(trapField(s, 3, 2)).toBe(6);
    expect(trapField(s, 2, 4)).toBe(7);
    expect(trapField(s, 1, 3)).toBe(0);
  });

  it('hazardField indexes world base + hazard base + field and is 0 out of range', () => {
    const base = ARCADE_WORLD_BASE + HAZARD_BASE;
    const s = fake(base + 8);
    s.arcade[base + 2] = 9;
    s.arcade[base + 3] = 4;
    expect(hazardField(s, 2)).toBe(9);
    expect(hazardField(s, 3)).toBe(4);
    expect(hazardField(s, 1)).toBe(0);
    expect(hazardField(s, 100000)).toBe(0);
  });
});

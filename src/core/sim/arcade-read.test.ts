import { describe, expect, it } from 'vitest';
import { characterId } from '../data/ids';
import { DEFAULT_SIM_FLAGS } from '../flags';
import { arcadeE, arcadeLeft, hazardField, trapField } from './arcade-read';
import { createMatch } from './match';
import { ARCADE_E, ARCADE_WORLD_BASE, HAZARD_BASE, TRAP_STRIDE, TRAP_TABLE } from './state';

const r = [{ character: characterId('pax'), xp: 1 }];

function arcadeState() {
  return createMatch({ simVersion: 26, seed: 1, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1, p1: r, p2: r }).state;
}

describe('arcade-read', () => {
  it('arcadeE decodes id * ARCADE_E + field', () => {
    const s = arcadeState();
    s.arcade[3 * ARCADE_E + 5] = 77;
    expect(arcadeE(s, 3, 5)).toBe(77);
    expect(arcadeE(s, 3, 6)).toBe(0);
  });

  it('arcadeE is 0 out of range', () => {
    const s = arcadeState();
    expect(arcadeE(s, 100000, 0)).toBe(0);
  });

  it('arcadeLeft counts down to a deadline and floors at 0', () => {
    const s = arcadeState();
    s.arcade[2 * ARCADE_E + 4] = 100;
    expect(arcadeLeft(s, 2, 4, 40)).toBe(60);
    expect(arcadeLeft(s, 2, 4, 100)).toBe(0);
    expect(arcadeLeft(s, 2, 4, 150)).toBe(0);
  });

  it('trapField indexes world slots by TRAP_STRIDE', () => {
    const s = arcadeState();
    s.arcade[ARCADE_WORLD_BASE + TRAP_TABLE + 2 * TRAP_STRIDE + 3] = 9;
    expect(trapField(s, 2, 3)).toBe(9);
    expect(trapField(s, 1, 3)).toBe(0);
    expect(trapField(s, 3, 3)).toBe(0);
  });

  it('hazardField reads from HAZARD_BASE', () => {
    const s = arcadeState();
    s.arcade[ARCADE_WORLD_BASE + HAZARD_BASE + 1] = 5;
    expect(hazardField(s, 1)).toBe(5);
    expect(hazardField(s, 0)).toBe(0);
  });

  it('reads 0 everywhere in Classic (zero-length block)', () => {
    const s = createMatch({ simVersion: 1, seed: 1, flags: DEFAULT_SIM_FLAGS, chapter: 1, difficulty: 1, p1: r, p2: r }).state;
    expect(s.arcade.length).toBe(0);
    expect(arcadeE(s, 0, 0)).toBe(0);
    expect(trapField(s, 0, 0)).toBe(0);
    expect(hazardField(s, 0)).toBe(0);
  });
});

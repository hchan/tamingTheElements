import { describe, expect, it } from 'vitest';
import { characterId } from '../../src/core/data/ids';
import { LUMINANCE_CYCLE_TICKS, LUMINANCE_PHASES, LUMINANCE_PHASE_TICKS } from '../../src/core/data/arcade-luminance';
import { DEFAULT_SIM_FLAGS } from '../../src/core/flags';
import { Cmd } from '../../src/core/sim/commands';
import { hash } from '../../src/core/sim/hash';
import { createMatch } from '../../src/core/sim/match';
import { step } from '../../src/core/sim/step';
import { skipIntro } from '../../src/core/sim/systems/arcade/round-testkit';
import { TERRAIN_CAP_PM } from '../../src/core/sim/arcade-numbers';
import { LUMINANCE_SIM_ON, luminanceDamage, luminanceElementPm, luminancePhaseIndexAt } from '../../src/core/sim/systems/arcade/luminance';

describe('luminance (dark)', () => {
  it('ships off', () => {
    expect(LUMINANCE_SIM_ON).toBe(false);
  });

  it('phase index: boundaries, wrap, negatives', () => {
    expect(luminancePhaseIndexAt(0)).toBe(0);
    expect(luminancePhaseIndexAt(LUMINANCE_PHASE_TICKS - 1)).toBe(0);
    expect(luminancePhaseIndexAt(LUMINANCE_PHASE_TICKS)).toBe(1);
    expect(luminancePhaseIndexAt(LUMINANCE_CYCLE_TICKS - 1)).toBe(LUMINANCE_PHASES.length - 1);
    expect(luminancePhaseIndexAt(LUMINANCE_CYCLE_TICKS)).toBe(0);
    expect(luminancePhaseIndexAt(-5)).toBe(0);
  });

  it('pm follows the LUT (noon favours fire, opposes water)', () => {
    const noon = 2 * LUMINANCE_PHASE_TICKS;
    expect(luminanceElementPm(noon, 'fire')).toBe(1100);
    expect(luminanceElementPm(noon, 'water')).toBe(950);
    expect(luminanceElementPm(noon, 'earth')).toBe(1000);
    expect(luminanceElementPm(noon, 'void')).toBe(1000);
  });

  it('flag off is an identity; on: favoured scales up through capDamage, opposed scales down, floored to an integer', () => {
    const noon = 2 * LUMINANCE_PHASE_TICKS;
    expect(luminanceDamage(37, noon, 'fire', 30)).toBe(37);
    expect(luminanceDamage(100, noon, 'fire', 100, true)).toBe(110);
    expect(luminanceDamage(37, noon, 'fire', 37, true)).toBe(40); // 40.7 floored
    expect(luminanceDamage(100, noon, 'water', 100, true)).toBe(95); // opposed penalty applies (not floored at charted)
    expect(luminanceDamage(37, noon, 'water', 37, true)).toBe(35); // 35.15 floored
    expect(luminanceDamage(100, noon, 'earth', 100, true)).toBe(100);
    expect(luminanceDamage(100, noon, 'fire', 10, true)).toBe(100);
    expect(luminanceDamage(100, noon, 'fire', 100, true)).toBeLessThanOrEqual((100 * TERRAIN_CAP_PM) / 1000);
  });

  it('flag off: a seeded arcade match hashes as on main', () => {
    const world = skipIntro(createMatch({
      simVersion: 13, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
      p1: [{ character: characterId('sindarosa'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
    }));
    world.state.x[0] = 800; world.state.y[0] = 600; world.state.x[1] = 860; world.state.y[1] = 600;
    for (let i = 0; i < 1600; i++) step(world, [Cmd.primary | Cmd.right, i % 7 === 0 ? Cmd.secondary : Cmd.primary]);
    expect(hash(world.state)).toBe(232751721); // measured on main's hit.ts before this slice
  });
});

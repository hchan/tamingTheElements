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
import { EventSink, SimEventKind } from '../../src/core/sim/events';
import { ARCADE_WORLD_BASE, ArcadeW, type SimState } from '../../src/core/sim/state';
import { LUMINANCE_SIM_ON, emitLuminancePhase, luminanceDamage, luminancePhaseChangedAt, luminanceElementPm, luminancePhaseIndexAt, luminanceStartPhase } from '../../src/core/sim/systems/arcade/luminance';

/** The first match seed whose cycle starts at `phase`. */
function seedStartingAt(phase: number): number {
  for (let seed = 0; seed < 1000; seed++) if (luminanceStartPhase(seed) === phase) return seed;
  throw new Error(`no seed starts at phase ${String(phase)}`);
}

const DAWN_SEED = seedStartingAt(0);
const NOON = 2 * LUMINANCE_PHASE_TICKS; // noon for a dawn start

/** The state of an arcade match with `seed`, at game tick `tick`. */
function stateAt(tick: number, seed = DAWN_SEED): SimState {
  const s = createMatch({
    simVersion: 13, seed, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('sindarosa'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  }).state;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.gameTick] = tick;
  return s;
}

describe('luminance (dark)', () => {
  it('ships off', () => {
    expect(LUMINANCE_SIM_ON).toBe(false);
  });

  it('the seed picks the start phase: all 8 are reached, and the same seed gives the same phases', () => {
    const seen = new Set<number>();
    for (let seed = 0; seed < 100; seed++) seen.add(luminancePhaseIndexAt(0, seed));
    expect([...seen].sort((a, b) => a - b)).toEqual(LUMINANCE_PHASES.map((_, i) => i));
    const run = (seed: number): number[] => LUMINANCE_PHASES.map((_, i) => luminancePhaseIndexAt(i * LUMINANCE_PHASE_TICKS, seed));
    for (const seed of [0, 7, -3, 0x7fffffff]) expect(run(seed)).toEqual(run(seed));
    // The state stores the seed signed (`seed | 0`); it gives the same phases as the unsigned seed of the match setup.
    expect(run(0xfedcba98 | 0)).toEqual(run(0xfedcba98));
  });

  it('phase index: boundaries, wrap, negatives, from the seeded start', () => {
    for (const start of [0, 5]) {
      const seed = seedStartingAt(start);
      const at = (t: number): number => luminancePhaseIndexAt(t, seed);
      const after = (n: number): number => (start + n) % LUMINANCE_PHASES.length;
      expect(at(0)).toBe(start);
      expect(at(LUMINANCE_PHASE_TICKS - 1)).toBe(start);
      expect(at(LUMINANCE_PHASE_TICKS)).toBe(after(1));
      expect(at(LUMINANCE_CYCLE_TICKS - 1)).toBe(after(LUMINANCE_PHASES.length - 1));
      expect(at(LUMINANCE_CYCLE_TICKS)).toBe(start);
      expect(at(-5)).toBe(start);
    }
  });

  it('phase change: true only on the first tick of each phase, wraps with the cycle', () => {
    expect(luminancePhaseChangedAt(0)).toBe(true);
    expect(luminancePhaseChangedAt(1)).toBe(false);
    expect(luminancePhaseChangedAt(LUMINANCE_PHASE_TICKS - 1)).toBe(false);
    expect(luminancePhaseChangedAt(LUMINANCE_PHASE_TICKS)).toBe(true);
    expect(luminancePhaseChangedAt(LUMINANCE_CYCLE_TICKS - 1)).toBe(false);
    expect(luminancePhaseChangedAt(LUMINANCE_CYCLE_TICKS)).toBe(true);
    expect(luminancePhaseChangedAt(-1)).toBe(false);
    let n = 0;
    for (let t = 0; t < LUMINANCE_CYCLE_TICKS; t++) if (luminancePhaseChangedAt(t)) n++;
    expect(n).toBe(LUMINANCE_PHASES.length);
  });

  it('emit path: nothing while the flag is false; with it on, one event every 750 ticks, from the seeded start', () => {
    const seed = seedStartingAt(6);
    const off = new EventSink(LUMINANCE_PHASE_TICKS);
    expect(emitLuminancePhase(off, LUMINANCE_PHASE_TICKS, seed)).toBe(false);
    expect(off.events).toHaveLength(0);
    const at: number[] = [];
    const phases: number[] = [];
    for (let t = 0; t <= LUMINANCE_CYCLE_TICKS; t++) {
      const sink = new EventSink(t);
      if (!emitLuminancePhase(sink, t, seed, true)) continue;
      expect(sink.events).toHaveLength(1);
      expect(sink.events[0]).toMatchObject({ kind: SimEventKind.luminancePhase, sourceId: 0 });
      at.push(t);
      phases.push(sink.events[0]?.['phase'] ?? -1);
    }
    expect(at).toEqual([0, 750, 1500, 2250, 3000, 3750, 4500, 5250, 6000]);
    expect(phases).toEqual([6, 7, 0, 1, 2, 3, 4, 5, 6]);
  });

  it('pm follows the LUT (noon favours fire, opposes water), and the seed moves the noon', () => {
    expect(luminanceElementPm(NOON, DAWN_SEED, 'fire')).toBe(1100);
    expect(luminanceElementPm(NOON, DAWN_SEED, 'water')).toBe(950);
    expect(luminanceElementPm(NOON, DAWN_SEED, 'earth')).toBe(1000);
    expect(luminanceElementPm(NOON, DAWN_SEED, 'void')).toBe(1000);
    expect(luminanceElementPm(0, seedStartingAt(2), 'fire')).toBe(1100);
  });

  it('flag off is an identity', () => {
    expect(luminanceDamage(stateAt(NOON), 37, 'fire', 37)).toBe(37);
    expect(luminanceDamage(stateAt(NOON), 8, 'water', 8)).toBe(8);
  });

  it('on: an 8 damage hit is exactly 8.8 favoured and 7.6 opposed, also in the Float64 HP', () => {
    const s = stateAt(NOON);
    const up = luminanceDamage(s, 8, 'fire', 8, true);
    const down = luminanceDamage(s, 8, 'water', 8, true);
    expect(up).toBe(8.8);
    expect(down).toBe(7.6);
    s.hp[0] = up;
    s.hp[1] = down;
    expect([s.hp[0], s.hp[1]]).toEqual([8.8, 7.6]);
  });

  it('on: reads the game tick and the match seed of the state', () => {
    expect(luminanceDamage(stateAt(0), 100, 'fire', 100, true)).toBe(100); // dawn favours air
    expect(luminanceDamage(stateAt(0, seedStartingAt(2)), 100, 'fire', 100, true)).toBe(110);
    expect(luminanceDamage(stateAt(NOON), 100, 'fire', 100, true)).toBe(110);
  });

  it('on: the boost goes through capDamage, nothing is rounded', () => {
    const s = stateAt(NOON);
    expect(luminanceDamage(s, 37, 'fire', 37, true)).toBe((37 * 1100) / 1000);
    expect(luminanceDamage(s, 37, 'water', 37, true)).toBe((37 * 950) / 1000);
    expect(luminanceDamage(s, 100, 'earth', 100, true)).toBe(100);
    expect(luminanceDamage(s, 100, 'fire', 10, true)).toBe(100);
    expect(luminanceDamage(s, 100, 'fire', 100, true)).toBeLessThanOrEqual((100 * TERRAIN_CAP_PM) / 1000);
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

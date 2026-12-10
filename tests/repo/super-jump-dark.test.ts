import { describe, expect, it, vi } from 'vitest';
import { DASH_COOLDOWN_TICKS, DASH_RECOVERY_TICKS, DASH_TICKS, SUPER_JUMP_COOLDOWN_TICKS, SUPER_JUMP_ENABLED, SUPER_JUMP_RECOVERY_TICKS } from '../../src/core/data/arcade';
import { characterId } from '../../src/core/data/ids';
import { DEFAULT_SIM_FLAGS } from '../../src/core/flags';
import { now } from '../../src/core/sim/clock';
import { Cmd } from '../../src/core/sim/commands';
import { createMatch } from '../../src/core/sim/match';
import { ARCADE_E, ArcadeE } from '../../src/core/sim/state';
import { step } from '../../src/core/sim/step';
import type { SimWorld } from '../../src/core/sim/world';
import { skipIntro } from '../../src/core/sim/systems/arcade/round-testkit';
import { canAct, isInvulnerable } from '../../src/core/sim/systems/arcade/stun';

const flag = vi.hoisted(() => ({ on: false }));
vi.mock('../../src/core/data/arcade', async (orig) => {
  const m = await orig<typeof import('../../src/core/data/arcade')>();
  return new Proxy(m, { get: (t, k) => (k === 'SUPER_JUMP_ENABLED' ? flag.on : (Reflect.get(t, k) as unknown)) });
});

const E = (id: number, f: number): number => id * ARCADE_E + f;
const JUMP = Cmd.dash | Cmd.up | Cmd.down | Cmd.right;

function duel(): SimWorld {
  const world = skipIntro(createMatch({
    simVersion: 13, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('sindarosa'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  }));
  const s = world.state;
  s.x[0] = 300; s.y[0] = 300; s.x[1] = 1500; s.y[1] = 900;
  return world;
}

function reach(cmd: number): { dx: number; world: SimWorld; g0: number } {
  const world = duel();
  const x0 = world.state.x[0] ?? 0;
  const g0 = now(world.state);
  step(world, [cmd, 0]);
  for (let i = 0; i < DASH_TICKS + 30; i++) step(world, [0, 0]);
  return { dx: (world.state.x[0] ?? 0) - x0, world, g0 };
}

describe('super jump (FUN-DESIGN 2.7, dark)', () => {
  it('is dark by default', () => {
    expect(SUPER_JUMP_ENABLED).toBe(false);
  });

  it('off: the up+down+dash chord is a plain dash', () => {
    flag.on = false;
    const plain = reach(Cmd.dash | Cmd.right);
    const chord = reach(JUMP);
    expect(chord.dx).toBe(plain.dx);
    expect(chord.world.state.arcade[E(0, ArcadeE.dashReadyAt)]).toBe(chord.g0 + DASH_COOLDOWN_TICKS);
    expect(chord.world.state.arcade[E(0, ArcadeE.rollMark)]).toBe(0);
  });

  it('on: a higher arc (farther reach), a longer rest and a longer cooldown', () => {
    flag.on = true;
    const plain = reach(Cmd.dash | Cmd.right);
    const jump = reach(JUMP);
    expect(jump.dx).toBeGreaterThan(plain.dx);
    expect(jump.world.state.arcade[E(0, ArcadeE.dashReadyAt)]).toBe(jump.g0 + SUPER_JUMP_COOLDOWN_TICKS);
    const world = duel();
    const s = world.state;
    const g0 = now(s);
    step(world, [JUMP, 0]);
    for (let t = 1; t < DASH_TICKS; t++) {
      expect(isInvulnerable(s, 0)).toBe(false); // punishable: no i-frames
      step(world, [0, 0]);
    }
    while (now(s) < g0 + DASH_TICKS + DASH_RECOVERY_TICKS) step(world, [0, 0]);
    expect(canAct(world, 0)).toBe(false);
    while (now(s) < g0 + DASH_TICKS + SUPER_JUMP_RECOVERY_TICKS) step(world, [0, 0]);
    expect(canAct(world, 0)).toBe(true);
    flag.on = false;
  });
});

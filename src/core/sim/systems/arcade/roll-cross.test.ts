import { describe, expect, it } from 'vitest';
import {
  DASH_COOLDOWN_TICKS, DASH_RECOVERY_TICKS, DASH_TICKS, ROLL_COOLDOWN_TICKS, ROLL_ENABLED, ROLL_LAND_PX, ROLL_RECOVERY_TICKS, ROLL_TRIGGER_PX,
} from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { Cmd } from '../../commands';
import { createMatch } from '../../match';
import { ARCADE_E, ArcadeE } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { skipIntro } from './round-testkit';
import { canAct, isInvulnerable } from './stun';

const E = (id: number, f: number): number => id * ARCADE_E + f;

function duel(gap: number): SimWorld {
  const world = skipIntro(createMatch({
    simVersion: 13, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('sindarosa'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  }));
  const s = world.state;
  s.x[0] = 300; s.y[0] = 300; s.dir[0] = 0;
  s.x[1] = 300 + (s.w[0] ?? 0) + gap; s.y[1] = 300; s.dir[1] = 4;
  return world;
}

describe('roll to cross (FUN-DESIGN 2.7)', () => {
  // skip reason: ROLL_ENABLED is false (NO-GO, shipped OFF, balance moved past tolerance); runs when it is flipped. See ideas/done/mvc-roll-cross-slice.md and ideas/done/skipped-tests-audit-1217.md.
  it.skipIf(!ROLL_ENABLED)('a dash toward an adjacent foe lands ROLL_LAND_PX behind it, with no push back', () => {
    const world = duel(20);
    const s = world.state;
    const g0 = now(s);
    step(world, [Cmd.dash | Cmd.right, 0]);
    for (let i = 0; i < DASH_TICKS + ROLL_RECOVERY_TICKS + 4; i++) step(world, [0, 0]);
    expect(s.x[0] ?? 0).toBeGreaterThanOrEqual((s.x[1] ?? 0) + (s.w[1] ?? 0) + ROLL_LAND_PX - 1);
    expect(s.arcade[E(0, ArcadeE.dashReadyAt)]).toBe(g0 + ROLL_COOLDOWN_TICKS);
  });

  it.skipIf(!ROLL_ENABLED)('is not invulnerable and rests ROLL_RECOVERY_TICKS, longer than a dash', () => {
    const world = duel(20);
    const s = world.state;
    const g0 = now(s);
    step(world, [Cmd.dash | Cmd.right, 0]);
    for (let t = 1; t < DASH_TICKS; t++) {
      expect(isInvulnerable(s, 0)).toBe(false);
      step(world, [0, 0]);
    }
    while (now(s) < g0 + DASH_TICKS + DASH_RECOVERY_TICKS) step(world, [0, 0]);
    expect(canAct(world, 0)).toBe(false); // a plain dash would be free here
    while (now(s) < g0 + DASH_TICKS + ROLL_RECOVERY_TICKS) step(world, [0, 0]);
    expect(canAct(world, 0)).toBe(true);
  });

  it('(off by default or on) a far foe or a dash away from the foe stays a plain dash', () => {
    for (const [gap, cmd] of [[ROLL_TRIGGER_PX + 200, Cmd.right], [20, Cmd.left]] as const) {
      const world = duel(gap);
      const g0 = now(world.state);
      step(world, [Cmd.dash | cmd, 0]);
      expect(world.state.arcade[E(0, ArcadeE.dashReadyAt)]).toBe(g0 + DASH_COOLDOWN_TICKS);
    }
  });
});

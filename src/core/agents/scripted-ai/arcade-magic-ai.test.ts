import { describe, expect, it } from 'vitest';
import { FREEZE_RANGE_X } from '../../data/arcade-magic';
import { TRAP_BOX_PX, TrapKind } from '../../data/arcade-traps';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { now } from '../../sim/clock';
import { createMatch } from '../../sim/match';
import { ARCADE_E, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, TRAP_TABLE, TrapF } from '../../sim/state';
import { skipIntro } from '../../sim/systems/arcade/round-testkit';
import type { SimWorld } from '../../sim/world';
import { createObservationView } from '../observation';
import { AI_EASY, AI_NORMAL, elementalSensible } from './arcade-ai';

function duel(hero: string, withMagic: boolean): SimWorld {
  const w = skipIntro(createMatch({
    simVersion: 168, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(hero), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  }));
  w.state.x[0] = 300; w.state.y[0] = 300; w.state.x[1] = 500; w.state.y[1] = 300;
  w.state.hp[0] = 100_000; w.state.hp[1] = 100_000;
  w.state.arcade[ARCADE_TEAM_BASE + ArcadeT.magic] = 3000;
  return w;
}
function arcadeOf(w: SimWorld): NonNullable<ReturnType<typeof createObservationView>['arcade']> {
  const a = createObservationView(w, 0).arcade;
  if (a === undefined) throw new Error('no arcade view');
  return a;
}
const want = (w: SimWorld): boolean => elementalSensible(AI_NORMAL, arcadeOf(w), 900, 200);
function putFoeTrap(w: SimWorld, x: number, y: number): void {
  const b = ARCADE_WORLD_BASE + TRAP_TABLE;
  const half = Math.trunc(TRAP_BOX_PX / 2);
  const a = w.state.arcade;
  a[b + TrapF.kind] = TrapKind.puddle; a[b + TrapF.team] = 1; a[b + TrapF.owner] = 1;
  a[b + TrapF.x] = x + Math.trunc((w.state.w[0] ?? 0) / 2) - half;
  a[b + TrapF.y] = y + Math.trunc((w.state.h[0] ?? 0) / 2) - half;
  a[b + TrapF.armAt] = now(w.state) + 100_000; a[b + TrapF.endAt] = now(w.state) + 100_000;
}

describe('AI magic casts (M7b)', () => {
  it('water casts Freeze with the foe in range, not out of range or root-immune', () => {
    expect(want(duel('curomo', true))).toBe(true);
    const far = duel('curomo', true);
    far.state.x[1] = 300 + FREEZE_RANGE_X + 50;
    expect(want(far)).toBe(false);
    const immune = duel('curomo', true);
    immune.state.arcade[1 * ARCADE_E + ArcadeE.rootImmuneUntil] = now(immune.state) + 100;
    expect(want(immune)).toBe(false);
  });

  it('water with the flag off keeps the Cleanse rule (nothing to cleanse: no cast)', () => {
    const off = duel('curomo', false);
    expect(arcadeOf(off).elemTarget).toBeUndefined();
    expect(want(off)).toBe(false);
  });

  it('void casts Remove with a foe trap in range, nothing without one or with the flag off', () => {
    const w = duel('eternal-void', true);
    expect(want(w)).toBe(false);
    putFoeTrap(w, 360, 320);
    expect(want(w)).toBe(true);
    const off = duel('eternal-void', false);
    putFoeTrap(off, 360, 320);
    expect(want(off)).toBe(false);
  });

  it('Easy never casts: on one state where Normal casts, Easy does not', () => {
    const view = arcadeOf(duel('curomo', true));
    expect(elementalSensible(AI_NORMAL, view, 900, 200)).toBe(true);
    expect(elementalSensible(AI_EASY, view, 900, 200)).toBe(false);
  });
});

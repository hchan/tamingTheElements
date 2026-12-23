import { describe, expect, it } from 'vitest';
import { MOTH_STEP_PX, TRAP_ARM_TICKS, TRAP_HIT_FLOOR, TRAP_LIFE_TICKS, TrapKind, TrapReason } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { Cmd } from '../../commands';
import { SimEventKind, type SimEvent } from '../../events';
import { hash } from '../../hash';
import { createMatch, type MatchSetup } from '../../match';
import { createSnapshotBuf, restore, snapshot } from '../../snapshot';
import { ARCADE_WORLD_BASE, ArcadeW, TRAP_STRIDE, TRAP_TABLE, TrapF } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { skipIntro } from './round-testkit';
import { trapKindOf } from './trap';

const T = (slot: number, f: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE + f;

function duel(summons: boolean, foeX = 900): SimWorld {
  const setup: MatchSetup = {
    simVersion: 149, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withSummons: summons }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('fiara'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
  const world = skipIntro(createMatch(setup));
  const s = world.state;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 0;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  s.x[0] = 300; s.y[0] = 300; s.dir[0] = 0;
  s.x[1] = foeX; s.y[1] = 360; s.dir[1] = 4;
  s.hp[1] = 10_000;
  return world;
}

function run(world: SimWorld, n: number): SimEvent[] {
  let out: SimEvent[] = [];
  for (let i = 0; i < n; i++) out = out.concat(step(world, [i === 0 ? Cmd.trap : 0, 0]));
  return out;
}

const of = (evs: readonly SimEvent[], kind: number): SimEvent[] => evs.filter((e) => e.kind === kind);

describe('Ember Moth chase and burst (dark, withSummons)', () => {
  it('Fiara plants a Fire Bomb with the flag off and a moth with it on', () => {
    expect(trapKindOf(duel(false).state, 0)).toBe(TrapKind.fireBomb);
    expect(trapKindOf(duel(true).state, 0)).toBe(TrapKind.moth);
    const off = of(run(duel(false), 2), SimEventKind.trapPlaced);
    expect(off[0]).toMatchObject({ trap: TrapKind.fireBomb });
    const on = of(run(duel(true), 2), SimEventKind.trapPlaced);
    expect(on[0]).toMatchObject({ trap: TrapKind.moth });
  });

  it('chases the foe by at most MOTH_STEP_PX per axis once armed', () => {
    const w = duel(true);
    const s = w.state;
    run(w, TRAP_ARM_TICKS);
    const slot = [0, 1, 2, 3].find((i) => s.arcade[T(i, TrapF.kind)] === TrapKind.moth) ?? -1;
    expect(slot).toBeGreaterThanOrEqual(0);
    const x0 = s.arcade[T(slot, TrapF.x)] ?? 0;
    const y0 = s.arcade[T(slot, TrapF.y)] ?? 0;
    const d0 = Math.abs((s.x[1] ?? 0) - x0);
    step(w, [0, 0]);
    const x1 = s.arcade[T(slot, TrapF.x)] ?? 0;
    const y1 = s.arcade[T(slot, TrapF.y)] ?? 0;
    expect(x1 - x0).toBe(MOTH_STEP_PX);
    expect(Math.abs(y1 - y0)).toBeLessThanOrEqual(MOTH_STEP_PX);
    expect(Math.abs((s.x[1] ?? 0) - x1)).toBeLessThan(d0);
  });

  it('bursts once on the foe for at least TRAP_HIT_FLOOR, and survives snapshot/restore', () => {
    const w = duel(true, 700);
    const evs = run(w, 1 + TRAP_ARM_TICKS + 120);
    const trig = of(evs, SimEventKind.trapTriggered);
    expect(trig).toHaveLength(1);
    expect(trig[0]).toMatchObject({ trap: TrapKind.moth, reason: TrapReason.overlap });
    expect(10_000 - (w.state.hp[1] ?? 0)).toBeGreaterThanOrEqual(TRAP_HIT_FLOOR);
    expect(TRAP_LIFE_TICKS[TrapKind.moth]).toBe(200);

    const w2 = duel(true, 900);
    run(w2, TRAP_ARM_TICKS + 5);
    const buf = createSnapshotBuf(w2.state);
    snapshot(w2.state, buf);
    const h = hash(w2.state);
    for (let i = 0; i < 20; i++) step(w2, [0, 0]);
    restore(w2.state, buf);
    expect(hash(w2.state)).toBe(h);
  });
});

describe('trapKindOf never answers the minion kind (dark, kind 6)', () => {
  it('a minion is placed by castTrap from a row, so the element helper stays a plain kind with every flag and stage', () => {
    for (const summons of [false, true]) {
      for (const stage of [0, 1, 2, 3, 4, 6]) {
        const w = duel(summons);
        w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = stage;
        for (const id of [0, 1]) {
          const k = trapKindOf(w.state, id);
          expect(k).not.toBe(TrapKind.minion);
          expect(k).toBeGreaterThanOrEqual(TrapKind.fireBomb);
        }
      }
    }
  });
});

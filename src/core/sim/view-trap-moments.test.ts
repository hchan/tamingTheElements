import { describe, expect, it } from 'vitest';
import { DEVIL_LIFE_TICKS, DEVIL_SHOVE_TICKS, GNARL_WHIP_TICKS, TRAP_BOX_PX, TrapKind } from '../data/arcade-traps';
import { characterId } from '../data/ids';
import { DEFAULT_SIM_FLAGS } from '../flags';
import { ArcadeW } from './state';
import { createMatch, type MatchSetup } from './match';
import { ARCADE_WORLD_BASE, TRAP_STRIDE, TRAP_TABLE, TrapF } from './state';
import { skipIntro } from './systems/arcade/round-testkit';
import { TRAP_MOMENT_HOLD, TRAP_MOMENT_STRIDE, TrapMoment } from './view-trap-moments';
import { createRenderView } from './view';
import type { SimWorld } from './world';

const T = (slot: number, f: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE + f;
const TICK = ARCADE_WORLD_BASE + ArcadeW.gameTick;

function duel(hero: string, arcade = true): SimWorld {
  const setup: MatchSetup = {
    simVersion: 149, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: arcade }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(hero), xp: 1 }],
    p2: [{ character: characterId('fiara'), xp: 1 }],
  };
  return skipIntro(createMatch(setup));
}

interface Trap { kind: number; armAt: number; endAt: number; team?: number; x?: number; y?: number }
function put(w: SimWorld, slot: number, t: Trap | null): void {
  const a = w.state.arcade;
  a[T(slot, TrapF.kind)] = t?.kind ?? 0;
  a[T(slot, TrapF.x)] = t?.x ?? 300;
  a[T(slot, TrapF.y)] = t?.y ?? 400;
  a[T(slot, TrapF.team)] = t?.team ?? 0;
  a[T(slot, TrapF.armAt)] = t?.armAt ?? 0;
  a[T(slot, TrapF.endAt)] = t?.endAt ?? 0;
  a[T(slot, TrapF.owner)] = 0;
}

/** Advances the game clock one tick and reads the moment at slot 0 as [code, left, x, y]. */
function next(w: SimWorld, v: ReturnType<typeof createRenderView>): number[] {
  w.state.arcade[TICK] = (w.state.arcade[TICK] ?? 0) + 1;
  return v.arcade()?.trapMoment.slice(0, TRAP_MOMENT_STRIDE) ?? [];
}

const g = (w: SimWorld): number => w.state.arcade[TICK] ?? 0;

describe('RenderArcade.trapMoment and trapPool (view only)', () => {
  it('Ash Maw bite: the code appears on the tick the trap vanishes early, holds, then clears; a timeout end is no moment', () => {
    const w = duel('sindarosa');
    const v = createRenderView(w);
    put(w, 0, { kind: TrapKind.spike, armAt: g(w), endAt: g(w) + 100 });
    expect(next(w, v)[0]).toBe(0);
    put(w, 0, null);
    expect(next(w, v)).toEqual([TrapMoment.bite, TRAP_MOMENT_HOLD, 300, 400]);
    expect(next(w, v)[0]).toBe(TrapMoment.bite);
    for (let i = 0; i < TRAP_MOMENT_HOLD; i++) next(w, v);
    expect(v.arcade()?.trapMoment[0]).toBe(0);
    // timeout: endAt reached on the vanish tick
    put(w, 0, { kind: TrapKind.spike, armAt: g(w), endAt: g(w) + 2 });
    next(w, v);
    put(w, 0, null);
    expect(next(w, v)[0]).toBe(0);
  });

  it('reading twice in one tick gives one moment and does not shorten the hold', () => {
    const w = duel('sindarosa');
    const v = createRenderView(w);
    put(w, 0, { kind: TrapKind.spike, armAt: g(w), endAt: g(w) + 100 });
    next(w, v);
    put(w, 0, null);
    next(w, v);
    v.arcade();
    v.arcade();
    expect(v.arcade()?.trapMoment[1]).toBe(TRAP_MOMENT_HOLD);
  });

  it('Rime Urchin: burst when it vanishes early, douse when a foe fire bomb ends on it the same tick', () => {
    const w = duel('morblass');
    const v = createRenderView(w);
    put(w, 0, { kind: TrapKind.spike, armAt: g(w), endAt: g(w) + 100 });
    next(w, v);
    put(w, 0, null);
    expect(next(w, v)[0]).toBe(TrapMoment.burst);
    for (let i = 0; i < TRAP_MOMENT_HOLD; i++) next(w, v);
    put(w, 0, { kind: TrapKind.spike, armAt: g(w), endAt: g(w) + 100, team: 0 });
    put(w, 1, { kind: TrapKind.fireBomb, armAt: g(w), endAt: g(w) + 100, team: 1, x: 300 + TRAP_BOX_PX / 2, y: 400 });
    next(w, v);
    put(w, 0, null);
    put(w, 1, null);
    expect(next(w, v)[0]).toBe(TrapMoment.douse);
  });

  it('Magma Vent: trapPool is 1 only for the Lavax pool stage and erupt fires on the armed to pool tick', () => {
    const w = duel('lavax');
    const v = createRenderView(w);
    put(w, 0, { kind: TrapKind.fireBomb, armAt: g(w), endAt: g(w) + 100 });
    expect(next(w, v)[0]).toBe(0);
    expect(v.arcade()?.trapPool[0]).toBe(0);
    put(w, 0, { kind: TrapKind.fireBomb, armAt: -1, endAt: g(w) + 100 });
    expect(next(w, v)[0]).toBe(TrapMoment.erupt);
    expect(v.arcade()?.trapPool[0]).toBe(1);
    expect(v.arcade()?.trapPool[1]).toBe(0);
    for (let i = 0; i < TRAP_MOMENT_HOLD; i++) next(w, v);
    expect(v.arcade()?.trapMoment[0]).toBe(0);
    expect(v.arcade()?.trapPool[0]).toBe(1);
  });

  it('Resonance Chime: ring 2 fires when the stage-2 gust vanishes', () => {
    const w = duel('echo');
    const v = createRenderView(w);
    put(w, 0, { kind: TrapKind.gust, armAt: -1, endAt: g(w) + 1 });
    next(w, v);
    put(w, 0, null);
    expect(next(w, v)[0]).toBe(TrapMoment.ring2);
  });

  it('Dust Devil shove and Gnarlroot whip are cadence ticks', () => {
    const d = duel('cyclonius');
    const dv = createRenderView(d);
    const end = g(d) + DEVIL_LIFE_TICKS + 5 * DEVIL_SHOVE_TICKS;
    put(d, 0, { kind: TrapKind.gust, armAt: -1, endAt: end });
    const codes: number[] = [];
    for (let i = 0; i < DEVIL_SHOVE_TICKS * 2; i++) { next(d, dv); codes.push(dv.arcade()?.trapMoment[0] ?? 0); }
    expect(codes.filter((c) => c === TrapMoment.shove).length).toBeGreaterThan(0);
    const w = duel('treenoc');
    const v = createRenderView(w);
    const arm = g(w);
    put(w, 0, { kind: TrapKind.spike, armAt: arm, endAt: arm + 1000 });
    let hit = -1;
    for (let i = 1; i <= GNARL_WHIP_TICKS; i++) { if (next(w, v)[0] === TrapMoment.whip) hit = g(w) - arm; }
    expect(hit).toBe(GNARL_WHIP_TICKS);
  });

  it('a round or phase change empties the table without a moment', () => {
    const w = duel('sindarosa');
    const v = createRenderView(w);
    put(w, 0, { kind: TrapKind.spike, armAt: g(w), endAt: g(w) + 100 });
    next(w, v);
    w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.round] = (w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.round] ?? 0) + 1;
    put(w, 0, null);
    expect(next(w, v)[0]).toBe(0);
  });

  it('a flag-off (Classic) view has no arcade block, and the existing trap fields are unchanged by the tracker', () => {
    expect(createRenderView(duel('sindarosa', false)).arcade()).toBeUndefined();
    const w = duel('sindarosa');
    put(w, 0, { kind: TrapKind.spike, armAt: g(w) + 5, endAt: g(w) + 100 });
    const before = Array.from(w.state.arcade);
    const ar = createRenderView(w).arcade();
    expect(Array.from(w.state.arcade)).toEqual(before);
    expect(ar?.traps[0]).toBe(TrapKind.spike);
    expect(ar?.trapMoment.every((n) => n === 0)).toBe(true);
  });
});

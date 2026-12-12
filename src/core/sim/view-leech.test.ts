import { describe, expect, it } from 'vitest';
import { LEECH_OWNER, TRAP_ARM_TICKS, TrapKind } from '../data/arcade-traps';
import { characterId } from '../data/ids';
import { DEFAULT_SIM_FLAGS } from '../flags';
import { now } from './clock';
import { EventSink } from './events';
import { createMatch, type MatchSetup } from './match';
import { ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeT, ArcadeW, TRAP_STRIDE, TRAP_TABLE, TrapF } from './state';
import { Press } from './systems/arcade/buffer';
import { skipIntro } from './systems/arcade/round-testkit';
import { castTrap } from './systems/arcade/trap';
import { createRenderView } from './view';
import type { SimWorld } from './world';

const T = (slot: number, f: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE + f;

function duel(hero: string): SimWorld {
  const setup: MatchSetup = {
    simVersion: 149, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(hero), xp: 1 }],
    p2: [{ character: characterId('fiara'), xp: 1 }],
  };
  const w = skipIntro(createMatch(setup));
  w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 0;
  w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  return w;
}

function plant(w: SimWorld, leech: boolean): void {
  const s = w.state;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressTick + Press.trap] = now(s) + 1;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] = (s.arcade[ARCADE_TEAM_BASE + ArcadeT.pressUsed] ?? 0) & ~(1 << Press.trap);
  castTrap(w, new EventSink(s.world[0] ?? 0), 0, false, leech);
}

describe('RenderArcade.trapOwner and trapLatched (read-only, for the Brine Leech view)', () => {
  it('carry the planting hero per slot, and an empty slot reads empty', () => {
    for (const hero of [LEECH_OWNER, 'ishimi']) {
      const w = duel(hero);
      const v = createRenderView(w);
      expect(v.arcade()?.trapOwner[0]).toBe('');
      plant(w, true);
      expect(w.state.arcade[T(0, TrapF.kind)]).toBe(TrapKind.puddle);
      expect(v.arcade()?.trapOwner[0]).toBe(hero);
      expect(v.arcade()?.trapOwner[1]).toBe('');
    }
  });

  it('trapLatched is 1 only for a latched (armAt < 0) Puddle owned by Curomo; arrays are reused', () => {
    const w = duel(LEECH_OWNER);
    const s = w.state;
    const v = createRenderView(w);
    const first = v.arcade()?.trapLatched;
    plant(w, true);
    expect(v.arcade()?.trapLatched[0]).toBe(0);
    s.arcade[T(0, TrapF.armAt)] = now(s) + TRAP_ARM_TICKS;
    expect(v.arcade()?.trapLatched[0]).toBe(0); // arming
    s.arcade[T(0, TrapF.armAt)] = -1;
    expect(v.arcade()?.trapLatched[0]).toBe(1);
    expect(v.arcade()?.trapLatched).toBe(first);
    s.arcade[T(0, TrapF.owner)] = 1; // the same slot owned by a non-Curomo hero is not a leech
    expect(v.arcade()?.trapLatched[0]).toBe(0);
  });

  it('reading the view leaves the sim arrays untouched', () => {
    const w = duel(LEECH_OWNER);
    plant(w, true);
    const before = Array.from(w.state.arcade);
    createRenderView(w).arcade();
    expect(Array.from(w.state.arcade)).toEqual(before);
  });
});

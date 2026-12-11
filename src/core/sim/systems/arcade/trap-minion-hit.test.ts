import { describe, expect, it } from 'vitest';
import { MINION_HP } from '../../../data/arcade-minions';
import { TrapKind, TrapReason } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { EventSink, SimEventKind } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_E, ARCADE_WORLD_BASE, ArcadeE, ArcadeW, TRAP_STRIDE, TRAP_TABLE, TrapF } from '../../state';
import type { SimWorld } from '../../world';
import { skipIntro } from './round-testkit';
import { minionBlocks, minionMeleeHit } from './trap-minion';

const T = (f: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + f;

/** A stepped arcade duel with a hand-placed armed team-0 minion (kind 6, armAt -MINION_HP) at (500, 300). */
function duelWithMinion(): SimWorld {
  const setup: MatchSetup = {
    simVersion: 149, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('fiara'), xp: 1 }],
    p2: [{ character: characterId('rokcore'), xp: 1 }],
  };
  const w = skipIntro(createMatch(setup));
  const s = w.state;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 0;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  s.arcade[T(TrapF.kind)] = TrapKind.minion;
  s.arcade[T(TrapF.team)] = 0;
  s.arcade[T(TrapF.owner)] = 0;
  s.arcade[T(TrapF.x)] = 500;
  s.arcade[T(TrapF.y)] = 300;
  s.arcade[T(TrapF.armAt)] = -MINION_HP;
  s.arcade[T(TrapF.endAt)] = now(s) + 300;
  return w;
}

function shot(w: SimWorld, team: number, dmg: number): number {
  const s = w.state;
  const id = 2;
  s.team[id] = team; s.owner[id] = team; s.hp[id] = dmg; s.w[id] = 10; s.h[id] = 10;
  s.x[id] = 505; s.y[id] = 305;
  return id;
}

describe('minion hits (dark kind 6)', () => {
  it('a foe shot is blocked and leaves -(hp - damage)', () => {
    const w = duelWithMinion();
    const sink = new EventSink(now(w.state));
    expect(minionBlocks(w.state, sink, shot(w, 1, 7))).toBe(true);
    expect(w.state.arcade[T(TrapF.armAt)]).toBe(-(MINION_HP - 7));
    expect(sink.events.some((e) => e.kind === SimEventKind.projectileBlocked)).toBe(true);
  });

  it('repeated shots end it broken', () => {
    const w = duelWithMinion();
    const sink = new EventSink(now(w.state));
    const id = shot(w, 1, 15);
    expect(minionBlocks(w.state, sink, id)).toBe(true);
    expect(minionBlocks(w.state, sink, id)).toBe(true);
    expect(w.state.arcade[T(TrapF.kind)]).toBe(TrapKind.minion);
    expect(minionBlocks(w.state, sink, id)).toBe(true);
    expect(w.state.arcade[T(TrapF.kind)]).toBe(0);
    expect(sink.events.some((e) => e.kind === SimEventKind.trapTriggered && e['reason'] === TrapReason.broken)).toBe(true);
  });

  it('own-team shots pass through', () => {
    const w = duelWithMinion();
    expect(minionBlocks(w.state, new EventSink(now(w.state)), shot(w, 0, 7))).toBe(false);
    expect(w.state.arcade[T(TrapF.armAt)]).toBe(-MINION_HP);
  });

  it('a foe swing hurts it once per swing', () => {
    const w = duelWithMinion();
    const s = w.state;
    const id = 3;
    s.team[id] = 1; s.hp[id] = 9; s.w[id] = 40; s.h[id] = 40; s.x[id] = 510; s.y[id] = 310;
    const sink = new EventSink(now(s));
    minionMeleeHit(s, sink, id);
    minionMeleeHit(s, sink, id);
    expect(s.arcade[T(TrapF.armAt)]).toBe(-(MINION_HP - 9));
    expect(s.arcade[id * ARCADE_E + ArcadeE.rollMark]).not.toBe(0);
  });

  it('with no minion entry both hooks leave the arcade array unchanged', () => {
    const w = duelWithMinion();
    const s = w.state;
    s.arcade.fill(0, T(0), T(0) + TRAP_STRIDE);
    const id = shot(w, 1, 7);
    s.w[3] = 40; s.h[3] = 40; s.x[3] = 510; s.y[3] = 310; s.team[3] = 1; s.hp[3] = 9;
    const before = s.arcade.slice();
    const sink = new EventSink(now(s));
    expect(minionBlocks(s, sink, id)).toBe(false);
    minionMeleeHit(s, sink, 3);
    expect(s.arcade).toEqual(before);
  });
});

import { describe, expect, it } from 'vitest';
import { TRAP_ARM_TICKS, TrapKind, TrapReason } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { Cmd } from '../../commands';
import { EventSink, SimEventKind, type SimEvent } from '../../events';
import { hash } from '../../hash';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_WORLD_BASE, ArcadeW, TRAP_STRIDE, TRAP_TABLE, TrapF } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { skipIntro } from './round-testkit';
import { snagHit } from './snag';
import { douseMoths } from './trap';

const T = (slot: number, f: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE + f;

function duel(summons: boolean): SimWorld {
  const setup: MatchSetup = {
    simVersion: 149, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withSummons: summons }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('fiara'), xp: 1 }],
    p2: [{ character: characterId('curomo'), xp: 1 }],
  };
  const world = skipIntro(createMatch(setup));
  const s = world.state;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 0;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  s.x[0] = 300; s.y[0] = 300; s.dir[0] = 0;
  s.x[1] = 1100; s.y[1] = 360; s.dir[1] = 4;
  s.hp[1] = 10_000;
  return world;
}

/** A world with an armed moth (team 0) that is still far from the foe. */
function withMoth(): SimWorld {
  const w = duel(true);
  step(w, [Cmd.trap, 0]);
  for (let i = 0; i < TRAP_ARM_TICKS + 2; i++) step(w, [0, 0]);
  return w;
}

const mothSlot = (w: SimWorld): number => [0, 1, 2, 3].find((i) => w.state.arcade[T(i, TrapF.kind)] === TrapKind.moth) ?? -1;
const doused = (evs: readonly SimEvent[]): SimEvent[] => evs.filter((e) => e.kind === SimEventKind.trapTriggered && e['reason'] === TrapReason.doused);

describe('Ember Moth counterplay (dark, withSummons)', () => {
  it('an armed enemy Puddle overlapping the moth douses it without a burst', () => {
    const w = withMoth();
    const s = w.state;
    const slot = mothSlot(w);
    expect(slot).toBeGreaterThanOrEqual(0);
    const free = [0, 1, 2, 3].find((i) => i !== slot && s.arcade[T(i, TrapF.kind)] === 0) ?? -1;
    s.arcade[T(free, TrapF.kind)] = TrapKind.puddle;
    s.arcade[T(free, TrapF.team)] = 1;
    s.arcade[T(free, TrapF.owner)] = 1;
    s.arcade[T(free, TrapF.x)] = (s.arcade[T(slot, TrapF.x)] ?? 0) + 4;
    s.arcade[T(free, TrapF.y)] = s.arcade[T(slot, TrapF.y)] ?? 0;
    s.arcade[T(free, TrapF.armAt)] = 0;
    s.arcade[T(free, TrapF.endAt)] = 1_000_000;
    const hp = s.hp[1];
    const evs = step(w, [0, 0]);
    expect(doused(evs)).toHaveLength(1);
    expect(s.arcade[T(slot, TrapF.kind)]).toBe(0);
    expect(s.hp[1]).toBe(hp);
  });

  it('a Water cast over the moth douses it; a same-team cast does not', () => {
    const w = withMoth();
    const s = w.state;
    const slot = mothSlot(w);
    const x = s.arcade[T(slot, TrapF.x)] ?? 0;
    const y = s.arcade[T(slot, TrapF.y)] ?? 0;
    douseMoths(s, new EventSink(0), 0, x, y, 20, 20);
    expect(s.arcade[T(slot, TrapF.kind)]).toBe(TrapKind.moth);
    const sink = new EventSink(0);
    douseMoths(s, sink, 1, x, y, 20, 20);
    expect(s.arcade[T(slot, TrapF.kind)]).toBe(0);
    expect(doused(sink.events)).toHaveLength(1);
  });

  it('KO of the owner removes the moth with no burst', () => {
    const w = withMoth();
    const s = w.state;
    const slot = mothSlot(w);
    s.hp[0] = 0;
    const evs = step(w, [0, 0]);
    expect(s.arcade[T(slot, TrapF.kind)]).toBe(0);
    expect(doused(evs)).toHaveLength(1);
    expect(s.hp[1]).toBe(10_000);
  });

  it('Snag never targets a moth: a snag hit leaves it alone', () => {
    const w = withMoth();
    const s = w.state;
    const slot = mothSlot(w);
    const before = Array.from(s.arcade.slice(T(slot, 0), T(slot, 0) + TRAP_STRIDE));
    snagHit(w, new EventSink(0), 1, 0);
    expect(Array.from(s.arcade.slice(T(slot, 0), T(slot, 0) + TRAP_STRIDE))).toEqual(before);
  });

  it('flag off: a Fire Bomb is planted, no moth exists, and runs stay identical', () => {
    const a = duel(false);
    const b = duel(false);
    step(a, [Cmd.trap, 0]);
    step(b, [Cmd.trap, 0]);
    for (let i = 0; i < 5; i++) { step(a, [0, 0]); step(b, [0, 0]); }
    expect(mothSlot(a)).toBe(-1);
    expect([0, 1, 2, 3].some((i) => a.state.arcade[T(i, TrapF.kind)] === TrapKind.fireBomb)).toBe(true);
    expect(hash(a.state)).toBe(hash(b.state));
  });
});

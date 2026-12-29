import { describe, expect, it } from 'vitest';
import { ASSIST_ENTRY_TICKS } from '../../../data/arcade-assist';
import { PARRY_STUN_TICKS, TRAP_ARM_TICKS, TRAP_BOX_PX } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { Cmd } from '../../commands';
import { SimEventKind, type SimEvent } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_E, ARCADE_WORLD_BASE, ArcadeE, TRAP_TABLE, TrapF } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { G, duel, of } from './guard-testkit';
import { skipIntro } from './round-testkit';

const E = (id: number, f: number): number => id * ARCADE_E + f;
const T = (f: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + f;
const stunLeft = (w: SimWorld, id: number): number => Math.max(0, (w.state.arcade[E(id, ArcadeE.stunUntil)] ?? 0) - now(w.state));

/** Moves fighter 0 onto team 1's trap, if it is still there. */
function ontoTrap(w: SimWorld): void {
  const s = w.state;
  if ((s.arcade[T(TrapF.kind)] ?? 0) === 0) return;
  s.x[0] = (s.arcade[T(TrapF.x)] ?? 0) + TRAP_BOX_PX / 2 - Math.trunc((s.w[0] ?? 0) / 2);
  s.y[0] = (s.arcade[T(TrapF.y)] ?? 0) + TRAP_BOX_PX / 2 - Math.trunc((s.h[0] ?? 0) / 2);
}

/** Team 0 (entity 0) walks onto the trap of `planter` (entity 1), far from it, sending `cmd(i)`; returns the events. */
function onTrap(planter: string, cmd: (i: number) => number): { world: SimWorld; events: SimEvent[]; hp: number } {
  const world = duel('pax', planter);
  const s = world.state;
  s.x[0] = 100; s.y[0] = 100; s.x[1] = 900; s.y[1] = 300;
  step(world, [0, Cmd.trap]);
  for (let i = 0; i < TRAP_ARM_TICKS + 2; i++) step(world, [cmd(-1), 0]);
  const hp = s.hp[0] ?? 0;
  const events: SimEvent[] = [];
  for (let i = 0; i < 300; i++) {
    ontoTrap(world);
    events.push(...step(world, [cmd(i), 0]));
    if (of(events, SimEventKind.parried).length > 0) break;
  }
  return { world, events, hp };
}

describe('parry: the point hero is not stunned for a swing he did not make', () => {
  it('parrying a partner assist swing does not stun the point hero, who did not swing', () => {
    const setup: MatchSetup = {
      simVersion: 166, seed: 5, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, yAssist: true }, chapter: 1, difficulty: 1,
      p1: [{ character: characterId('fiara'), xp: 1 }, { character: characterId('curomo'), xp: 1, assist: 0 }],
      p2: [{ character: characterId('pax'), xp: 1 }],
    };
    const world = skipIntro(createMatch(setup));
    const s = world.state;
    [s.x[0], s.y[0], s.dir[0], s.x[2], s.y[2]] = [100, 100, 0, 800, 300];
    const g = now(s);
    step(world, [Cmd.assist, 0]);
    while (now(s) < g + ASSIST_ENTRY_TICKS - 1) step(world, [0, 0]);
    s.x[2] = (s.x[1] ?? 0) + 90;
    s.y[2] = s.y[1] ?? 0;
    const events: SimEvent[] = [];
    for (let i = 0; i < 40 && of(events, SimEventKind.parried).length === 0; i++) events.push(...step(world, [0, i === 0 ? G : 0]));
    expect(of(events, SimEventKind.parried)).toHaveLength(1);
    expect(stunLeft(world, 0)).toBe(0);
  });

  it('a swing of the point hero still stuns it', () => {
    const world = duel('pax', 'curomo');
    world.state.x[1] = 380;
    step(world, [G, Cmd.primary]);
    expect(of(step(world, [0, 0]), SimEventKind.parried)).toHaveLength(1);
    expect(stunLeft(world, 1)).toBeGreaterThanOrEqual(PARRY_STUN_TICKS - 1);
  });
});

describe('parry: a parried Snag does not root', () => {
  it('a tapped guard parries the rope and leaves the parrier free', () => {
    const world = duel('treenoc', 'pax');
    const s = world.state;
    s.x[0] = 300; s.y[0] = 300; s.dir[0] = 0; s.x[1] = 450; s.y[1] = 300; s.dir[1] = 4;
    const events: SimEvent[] = [];
    for (let i = 0; i < 20; i++) events.push(...step(world, [i === 0 ? Cmd.primary : 0, i === 0 ? G : 0]));
    expect(of(events, SimEventKind.parried)).toHaveLength(1);
    expect(of(events, SimEventKind.snag)).toEqual([]);
    expect(s.arcade[E(1, ArcadeE.rootUntil)]).toBe(0);
  });
});

describe('a held guard, as drawn, stops what the block-stun stops', () => {
  it('the Brine Leech does not latch on a guarding foe', () => {
    const { world, hp } = onTrap('curomo', () => G);
    expect(world.state.arcade[T(TrapF.armAt)]).toBeGreaterThanOrEqual(0); // -1 once latched
    expect(world.state.hp[0]).toBe(hp);
  });

  it('the Lava Crack pool does not drip on a guarding foe', () => {
    // The eruption is a hit (chipped through guard); the pool it leaves is the drip under test.
    const world = duel('pax', 'lavax');
    const s = world.state;
    s.x[0] = 100; s.y[0] = 100; s.x[1] = 900; s.y[1] = 300;
    step(world, [0, Cmd.trap]);
    for (let i = 0; i < TRAP_ARM_TICKS + 2; i++) step(world, [G, 0]);
    const x = s.arcade[T(TrapF.x)] ?? 0;
    const y = s.arcade[T(TrapF.y)] ?? 0;
    const hold = (): void => {
      s.x[0] = x + TRAP_BOX_PX / 2 - Math.trunc((s.w[0] ?? 0) / 2);
      s.y[0] = y + TRAP_BOX_PX / 2 - Math.trunc((s.h[0] ?? 0) / 2);
      step(world, [G, 0]);
    };
    for (let i = 0; i < 40; i++) hold();
    const hp = s.hp[0] ?? 0;
    for (let i = 0; i < 40; i++) hold();
    expect(s.hp[0]).toBe(hp);
  });
});

// Live rules: a shot parried against the left or right wall flies back and hits its shooter, narrow or wide.
import { describe, expect, it } from 'vitest';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { Cmd } from '../../commands';
import { SimEventKind, type SimEvent } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_WORLD_BASE, ArcadeW, cooldownIdx, EntityFlag, EntityKind, MAX_ENTITIES } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { skipIntro } from './round-testkit';

/**
 * Fighter 0 (`hero`) faces pax point-blank at a wall, their centres level in y; water stage, no patches. `into`: pax is
 * against the wall and `hero` `off` px further out, so the shot flies into it. Else `hero` is against the wall and fires away.
 */
function pointBlank(hero: string, right: boolean, into: boolean, off = 1): SimWorld {
  const setup: MatchSetup = {
    simVersion: 0, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(hero), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
  const w = skipIntro(createMatch(setup, true));
  const s = w.state;
  const a = w.arena;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 2;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  const [mw, mh, fw, fh] = [s.w[0] ?? 0, s.h[0] ?? 0, s.w[1] ?? 0, s.h[1] ?? 0];
  /** The x of a box `width` wide standing `off` px from the wall. */
  const at = (width: number, off: number): number => (right ? a.x + a.w - width - off : a.x + off);
  s.x[0] = at(mw, into ? off : 0);
  // Firing away, the foe's centre is 10 px further out than the shooter's.
  s.x[1] = into ? at(fw, 0) : at(fw, (mw - fw) / 2 + 10);
  s.y[1] = 300;
  s.y[0] = 300 + (fh - mh) / 2;
  return w;
}

const liveShot = (w: SimWorld): number => {
  for (let i = 0; i < MAX_ENTITIES; i++) {
    if (w.state.kind[i] === EntityKind.projectile && ((w.state.flags[i] ?? 0) & EntityFlag.alive) !== 0) return i;
  }
  return -1;
};

/** Presses the first ability until it is booked: the tick its shot spawns. */
function cast(w: SimWorld): number {
  for (let t = 0; t < 60; t++) {
    step(w, [Cmd.primary, 0]);
    if ((w.state.abil[cooldownIdx(0, 0)] ?? 0) > 0) return liveShot(w);
  }
  throw new Error('no cast');
}

// `wider`: the shot's width minus the body's. Only a wider one can spawn with its corner past the left wall.
const SHOTS = [
  { hero: 'cyclonius', name: 'Tornado', wider: -60 },
  { hero: 'sindarosa', name: 'Fire Blast', wider: -5 },
  { hero: 'lavax', name: 'Crimson Fire', wider: 0 },
  { hero: 'hyalia', name: 'Stinging Filament', wider: 10 },
];
const PLACES = [
  { wall: 'left', into: true }, { wall: 'right', into: true }, { wall: 'left', into: false }, { wall: 'right', into: false },
];
const CASES = SHOTS.flatMap((shot) => PLACES.map((place) => ({ ...shot, ...place, way: place.into ? 'into' : 'away from' })));

/** Pax parries `shot` on its first step; it must then fly back into fighter 0. */
function expectReturn(w: SimWorld, shot: number): void {
  const events: SimEvent[] = [...step(w, [0, Cmd.guard])];
  expect(events.filter((e) => e.kind === SimEventKind.parried)).toMatchObject([{ sourceId: shot, target: 1, reflected: 1 }]);
  for (let t = 0; t < 120 && liveShot(w) === shot; t++) events.push(...step(w, [0, 0]));
  expect(events.filter((e) => e.kind === SimEventKind.hitConfirmed)).toMatchObject([{ sourceId: shot, target: 0, attacker: 1 }]);
}

describe('a shot parried against a wall flies back and hits its shooter', () => {
  it.each(CASES)('$hero $name fired $way the $wall wall', ({ hero, wider, wall, into }) => {
    const w = pointBlank(hero, wall === 'right', into);
    const s = w.state;
    const shot = cast(w);
    expect((s.w[shot] ?? 0) - (s.w[0] ?? 0)).toBe(wider);
    expect(Math.sign(s.vx[shot] ?? 0)).toBe((wall === 'right') === into ? 1 : -1);
    expectReturn(w, shot);
  });

  // Hyalia starts level with pax; push-apart leaves it 4 px out, so the shot spawns 1 px past the wall.
  it('Stinging Filament fired into the left wall from 4 px off it, which spawns past the wall', () => {
    const w = pointBlank('hyalia', false, true, 0);
    const shot = cast(w);
    expect(w.state.x[shot]).toBeLessThan(w.arena.x);
    expectReturn(w, shot);
  });
});

// Live rules: a resting partner keeps its health, slows give back what they took, a point-blank wall shot still hit tests.
import { describe, expect, it } from 'vitest';
import { REST_HEAL_EVERY } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { Cmd } from '../../commands';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_WORLD_BASE, ArcadeW, cooldownIdx, countIdx, EntityFlag, EntityKind, MAX_ENTITIES } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { cleanseSlows } from '../debuffs';
import { applyHeal, applyTimedStatus, listStatuses, StatusId, SUPER_MAG_SCALE } from '../status';
import { skipIntro } from './round-testkit';

/** Team 0 = `p1` heroes (the first on the field), team 1 = one `p2`; water stage, no patches. */
function world(p1: string[], p2 = 'pax'): SimWorld {
  const setup: MatchSetup = {
    simVersion: 0, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: p1.map((c) => ({ character: characterId(c), xp: 1 })),
    p2: [{ character: characterId(p2), xp: 1 }],
  };
  const w = skipIntro(createMatch(setup, true));
  w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 2;
  w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  return w;
}

const place = (w: SimWorld, id: number, x: number, y: number): void => {
  w.state.x[id] = x;
  w.state.y[id] = y;
};

const shots = (w: SimWorld): number => {
  let n = 0;
  for (let i = 0; i < MAX_ENTITIES; i++) {
    if (w.state.kind[i] === EntityKind.projectile && ((w.state.flags[i] ?? 0) & EntityFlag.alive) !== 0) n++;
  }
  return n;
};

/** Presses the first ability until it is booked: the tick its shot spawns. */
function cast(w: SimWorld): void {
  for (let t = 0; t < 60; t++) {
    step(w, [Cmd.primary, 0]);
    if ((w.state.abil[cooldownIdx(0, 0)] ?? 0) > 0) return;
  }
  throw new Error('no cast');
}

describe('a resting partner never loses health', () => {
  it('keeps what a heal gave it above its rest cap before the tag', () => {
    const w = world(['sindarosa', 'cyclonius']);
    const s = w.state;
    place(w, 0, 300, 300);
    place(w, 2, 900, 300);
    const max = s.maxHp[0] ?? 0;
    s.restCap[0] = max / 2; // hit, rested: then healed on the field
    s.hp[0] = max / 2;
    applyHeal(w, 0, 'fire-heal');
    const healed = s.hp[0];
    expect(healed).toBeGreaterThan(max / 2);
    step(w, [Cmd.swap1, 0]);
    expect((s.flags[0] ?? 0) & EntityFlag.benched).not.toBe(0);
    expect(s.restCap[0]).toBeLessThan(healed); // the tag halves the gap, here downwards
    for (let t = 0; t < REST_HEAL_EVERY * 5; t++) step(w, [0, 0]);
    expect(s.hp[0]).toBe(healed);
  });
});

describe('stacked slows give back exactly what they took', () => {
  /** Three halvings in a row (a tidal slow and two Tide supers), the third of which needs a fourth decimal. */
  const slowThrice = (w: SimWorld): void => {
    for (const ticks of [20, 30, 40]) {
      expect(applyTimedStatus(w, 1, StatusId.superSlow, 0, ticks, -(w.state.speed[1] ?? 0) / 2)).toBe(true);
    }
  };
  const base = (w: SimWorld): number => w.state.baseSpeed[1] ?? 0;

  it('stores the amount it takes', () => {
    const w = world(['pax'], 'vortigal');
    slowThrice(w);
    const taken = listStatuses(w.state, 1).reduce((n, x) => n + x.magnitude / SUPER_MAG_SCALE, 0);
    expect(w.state.speed[1]).toBeCloseTo(base(w) + taken, 9);
  });

  it('when they run out', () => {
    const w = world(['pax'], 'vortigal');
    slowThrice(w);
    for (let t = 0; t < 60; t++) step(w, [0, 0]);
    expect(listStatuses(w.state, 1)).toEqual([]);
    expect(w.state.speed[1]).toBeCloseTo(base(w), 9);
  });

  it('and under Cleanse', () => {
    const w = world(['pax'], 'vortigal');
    slowThrice(w);
    expect(cleanseSlows(w, 1)).toBe(3);
    expect(w.state.speed[1]).toBeCloseTo(base(w), 9);
  });
});

describe('a shot fired point-blank into the left or top wall is still hit tested', () => {
  /**
   * Fighter 0 stands 1 px further from the wall than the foe (push-apart makes it 5 before the shot spawns), their centres
   * level on the other axis, so the auto-faced shot flies into the wall.
   */
  const pointBlank = (hero: string, up: boolean): SimWorld => {
    const w = world([hero]);
    const s = w.state;
    const [x, y] = up ? [500, w.arena.y] : [w.arena.x, 300];
    place(w, 1, x, y);
    if (up) place(w, 0, x + ((s.w[1] ?? 0) - (s.w[0] ?? 0)) / 2, y + 1);
    else place(w, 0, x + 1, y + ((s.h[1] ?? 0) - (s.h[0] ?? 0)) / 2);
    return w;
  };

  it.each([
    ['lavax', 'Crimson Fire left', false],
    ['sindarosa', 'Fire Blast left', false],
    ['hyalia', 'Stinging Filament left', false],
    ['lavax', 'Crimson Fire up', true],
    ['sindarosa', 'Fire Blast up', true],
  ])('%s: %s hits the foe against that wall', (hero, _name, up) => {
    const w = pointBlank(hero, up);
    const hp = w.state.hp[1] ?? 0;
    cast(w);
    expect(shots(w)).toBe(1);
    step(w, [0, 0]);
    expect(w.state.hp[1]).toBeLessThan(hp);
  });

  it('and one that misses still leaves on the next step and frees its place', () => {
    const w = pointBlank('lavax', false);
    const s = w.state;
    s.flags[1] = (s.flags[1] ?? 0) | EntityFlag.translucent;
    cast(w);
    step(w, [0, 0]);
    step(w, [0, 0]);
    expect(shots(w)).toBe(0);
    expect(s.abil[countIdx(0, 0)]).toBe(0);
  });
});

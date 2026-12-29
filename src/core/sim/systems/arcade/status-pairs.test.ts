// Two status effects on one hero at once (QA hunt 2026-12-28, ideas/done/two-effects-at-once-1228.md): what holds.
import { describe, expect, it } from 'vitest';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { EventSink } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_E, ARCADE_WORLD_BASE, ArcadeE, ArcadeW, EntityFlag } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { cleanseSlows, onProjectileHit } from '../debuffs';
import { applyBuff, applyTimedStatus, listStatuses, StatusId } from '../status';
import { applyOt } from './over-time';
import { skipIntro } from './round-testkit';
import { snagHit } from './snag';
import { freezeTarget } from './spell-freeze';
import { applyStun } from './stun';

const sink = new EventSink(0);

/** Fighter 0 (`p1[0]`) and fighter 1 (`victim`), far apart so nothing lands by itself; further heroes are partners. */
function world(victim: string, p1: string[] = ['morblass']): SimWorld {
  const setup: MatchSetup = {
    simVersion: 0, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withOverTime: true }, chapter: 1, difficulty: 1,
    p1: p1.map((c) => ({ character: characterId(c), xp: 1 })),
    p2: p1.map((_, i) => ({ character: characterId(i === 0 ? victim : 'pax'), xp: 1 })),
  };
  const w = skipIntro(createMatch(setup, true));
  w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  w.state.x[0] = 200;
  w.state.x[1] = 700;
  return w;
}
const run = (w: SimWorld, ticks: number): void => {
  for (let t = 0; t < ticks; t++) step(w, [0, 0]);
};
const tide = (w: SimWorld): void => {
  applyTimedStatus(w, 1, StatusId.superSlow, 0, 40, -(w.state.speed[1] ?? 0) / 2);
};
const ice = (w: SimWorld): void => { onProjectileHit(w, 'ice-blast', 1, 0); };

describe('a speed boost and slows, on a hero quick enough not to reach zero', () => {
  it.each([
    ['pax', 'adrenaline'],
    ['lavax', 'fire-dance'],
  ] as const)('%s returns to base speed after %s and two slows, in either order', (hero, buff) => {
    for (const buffFirst of [true, false]) {
      const w = world(hero);
      if (buffFirst) applyBuff(w, 1, buff);
      tide(w);
      ice(w);
      if (!buffFirst) applyBuff(w, 1, buff);
      run(w, 300);
      expect(listStatuses(w.state, 1)).toEqual([]);
      expect(w.state.speed[1]).toBeCloseTo(w.state.baseSpeed[1] ?? 0, 3);
    }
  });

  it('a Cleanse of both slows leaves only the boost, which then ends at base speed', () => {
    const w = world('pax');
    applyBuff(w, 1, 'adrenaline');
    tide(w);
    ice(w);
    expect(cleanseSlows(w, 1)).toBe(2);
    run(w, 200);
    expect(w.state.speed[1]).toBeCloseTo(w.state.baseSpeed[1] ?? 0, 3);
  });
});

describe('roots do not chain', () => {
  it('a second rope does not lengthen a root, and a Freeze is refused while roped', () => {
    const w = world('pax');
    snagHit(w, sink, 0, 1);
    const until = w.state.arcade[ARCADE_E + ArcadeE.rootUntil] ?? 0;
    expect(until).toBeGreaterThan(now(w.state));
    run(w, 5);
    snagHit(w, sink, 0, 1);
    expect(w.state.arcade[ARCADE_E + ArcadeE.rootUntil]).toBe(until);
    expect(freezeTarget(w, 0, 0)).toBe(-1);
  });
});

describe('a caster knocked out while its slow runs', () => {
  it('2v2: the Ice Blast slow still ends on time and gives the speed back', () => {
    const w = world('pax', ['morblass', 'pax']);
    ice(w);
    w.state.hp[0] = 0;
    run(w, 250);
    expect((w.state.flags[0] ?? 0) & EntityFlag.dead).not.toBe(0);
    expect(listStatuses(w.state, 1)).toEqual([]);
    expect(w.state.speed[1]).toBeCloseTo(w.state.baseSpeed[1] ?? 0, 3);
  });
});

describe('a knockout with everything running', () => {
  it.each(['pax', 'echo', 'rokcore', 'quarrak'])('%s starts the next round clean', (hero) => {
    const w = world(hero);
    const s = w.state;
    tide(w);
    ice(w);
    snagHit(w, sink, 0, 1);
    applyStun(w, sink, 0, 1, 20);
    applyOt(w, sink, 0, 1, 0);
    applyOt(w, sink, 0, 1, 3);
    applyTimedStatus(w, 1, StatusId.translucent, 1, 500, 0);
    applyTimedStatus(w, 1, StatusId.superArmour, 1, 500, 0);
    s.arcade[ARCADE_E + ArcadeE.trapSlowUntil] = now(s) + 500;
    s.hp[1] = 0;
    for (let t = 0; t < 1500 && (s.arcade[ARCADE_WORLD_BASE + ArcadeW.round] ?? 0) < 2; t++) step(w, [0, 0]);
    expect(s.arcade[ARCADE_WORLD_BASE + ArcadeW.round]).toBe(2);
    expect(listStatuses(s, 1)).toEqual([]);
    expect(s.speed[1]).toBe(s.baseSpeed[1]);
    expect((s.flags[1] ?? 0) & (EntityFlag.translucent | EntityFlag.frozen)).toBe(0);
    for (const f of [ArcadeE.rootUntil, ArcadeE.stunUntil, ArcadeE.trapSlowUntil]) {
      expect(s.arcade[ARCADE_E + f] ?? 0).toBeLessThanOrEqual(now(s));
    }
  });
});

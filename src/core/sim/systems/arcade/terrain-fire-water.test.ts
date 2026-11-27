import { describe, expect, it } from 'vitest';
import { ARCADE_P1_START_X, Weather } from '../../../data/arcade';
import { computeDamage } from '../../../rules/damage';
import { arcadeRaceNumbers } from '../../arcade-numbers';
import { TERRAIN_CAP_PM, TERRAIN_FIRE_PM, TERRAIN_WATER_HEAL_PM } from '../../arcade-numbers';
import { now } from '../../clock';
import { EventSink, type SimEvent } from '../../events';
import { createMatch } from '../../match';
import { ArcadeW } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { applyArcadeHit } from './hit';
import { terrainDamagePm } from './terrain';
import { AW, K, IDLE, FIRE, WATER, EARTH, of, setup, duel, terrain, run } from './terrain-testkit';

describe('fire patch (rule: own-element hero deals x2, total modifier capped)', () => {
  /** Attacker 0 (`att`) hits defender 1 (`def`) for `base` damage; returns the damage amount. */
  const hit = (att: string, def: string, stage: number, inPatch: boolean, weather = 0): number => {
    const w = duel(att, def);
    terrain(w, stage, [inPatch ? [260, 260, 160, 160] : [700, 260, 160, 160]]);
    if (weather !== 0) {
      w.state.arcade[AW(ArcadeW.weather)] = weather;
      w.state.arcade[AW(ArcadeW.weatherUntil)] = now(w.state) + 100;
    }
    const sink = new EventSink(0);
    applyArcadeHit(w, sink, 0, 0, 1, 10, 0, 0);
    return of(sink.events, K.damage)[0]?.['amount'] ?? NaN;
  };
  const race = (slug: string): number => arcadeRaceNumbers(slug)[1];

  it('doubles the damage of a fire hero standing on a fire patch', () => {
    const base = hit('sindarosa', 'pax', FIRE, false);
    expect(hit('sindarosa', 'pax', FIRE, true)).toBe((base * TERRAIN_FIRE_PM) / 1000);
  });

  it('does nothing outside the patch, on another stage, or for another element', () => {
    const base = hit('sindarosa', 'pax', FIRE, false);
    expect(hit('sindarosa', 'pax', WATER, true)).toBe(base);
    expect(hit('sindarosa', 'pax', EARTH, true)).toBe(base);
    expect(hit('curomo', 'pax', FIRE, true)).toBe(hit('curomo', 'pax', FIRE, false));
    expect(hit('rokcore', 'pax', FIRE, true)).toBe(hit('rokcore', 'pax', FIRE, false));
  });

  it('caps the total of chart x weather x terrain at TERRAIN_CAP_PM of the plain hit', () => {
    // Fire against air (x1.25) under the sun (x1.2) on a fire patch (x2) would be x3.0: capped at x2.5.
    const w = duel('sindarosa', 'echo');
    const s = w.state;
    const plain = computeDamage({ base: 10, attackerMult: s.dmgMult[0] ?? 1, attEl: 'void', defEl: 'void', defReductionPct: 0 });
    const capped = hit('sindarosa', 'echo', FIRE, true, Weather.sun);
    const pm = race('sindarosa');
    expect(capped).toBeCloseTo(((plain * TERRAIN_CAP_PM) / 1000 * pm) / 1000, 9);
    // Without the weather it is x1.25 x2 = x2.5, exactly the cap: not cut.
    expect(hit('sindarosa', 'echo', FIRE, true)).toBeCloseTo(((plain * 2.5) * pm) / 1000, 9);
    // Fire against water (x0.8) on a patch is x1.6 of the plain hit, under the cap: the plain x2 of the chart-cut hit.
    expect(hit('sindarosa', 'curomo', FIRE, true)).toBe(hit('sindarosa', 'curomo', FIRE, false) * 2);
  });

  it('the hit path never lowers a modified hit below the chart and weather value', () => {
    for (const weather of [0, Weather.sun, Weather.rain, Weather.sandstorm, Weather.gale, Weather.eclipse]) {
      for (const def of ['pax', 'echo', 'curomo', 'rokcore']) {
        expect(hit('sindarosa', def, FIRE, true, weather)).toBeGreaterThanOrEqual(hit('sindarosa', def, FIRE, false, weather));
      }
    }
  });

  it('terrainDamagePm reads the attacker, not the victim', () => {
    const w = duel('sindarosa', 'sindarosa');
    terrain(w, FIRE, [[260, 260, 160, 160]]);
    expect([terrainDamagePm(w.state, 0), terrainDamagePm(w.state, 1)]).toEqual([2000, 1000]);
  });
});

describe('water patch (rule: a water hero heals TERRAIN_WATER_HEAL_PM of max HP every TERRAIN_WATER_EVERY game ticks)', () => {
  const lowHp = (w: SimWorld, id: number): void => {
    w.state.hp[id] = (w.state.maxHp[id] ?? 0) / 2;
  };

  it('heals the standing water hero by 10 pm of its max HP on every 50th game tick', () => {
    const w = duel('curomo', 'sindarosa');
    terrain(w, WATER, [[260, 260, 160, 160]]);
    lowHp(w, 0);
    const max = w.state.maxHp[0] ?? 0;
    const heals: SimEvent[] = [];
    let last = w.state.hp[0] ?? 0;
    for (let i = 0; i < 200; i++) {
      const ev = step(w, IDLE);
      heals.push(...of(ev, K.patchHeal));
      const hp = w.state.hp[0] ?? 0;
      if (of(ev, K.patchHeal).length === 0) expect(hp).toBe(last);
      last = hp;
    }
    expect(heals.length).toBe(4);
    expect(heals.map((e) => e.sourceId)).toEqual([0, 0, 0, 0]);
    for (const e of heals) expect(e['amount']).toBeCloseTo((max * TERRAIN_WATER_HEAL_PM) / 1000, 9);
    expect(w.state.hp[0]).toBeCloseTo(max / 2 + (4 * max * TERRAIN_WATER_HEAL_PM) / 1000, 9);
  });

  it('heals 1 HP per 50 ticks at the 100 HP reference', () => {
    const w = duel('curomo', 'sindarosa');
    terrain(w, WATER, [[260, 260, 160, 160]]);
    w.state.maxHp[0] = 100;
    w.state.hp[0] = 50;
    run(w, 50);
    expect(w.state.hp[0]).toBe(51);
  });

  it('never heals above max HP, off the patch, on another stage, a non-water hero, or in the intro', () => {
    const full = duel('curomo', 'sindarosa');
    terrain(full, WATER, [[260, 260, 160, 160]]);
    expect(of(run(full, 120), K.patchHeal)).toHaveLength(0);
    const near = duel('curomo', 'sindarosa');
    terrain(near, WATER, [[260, 260, 160, 160]]);
    near.state.hp[0] = (near.state.maxHp[0] ?? 0) - 0.001;
    run(near, 60);
    expect(near.state.hp[0]).toBe(near.state.maxHp[0]);
    for (const [stage, rect, att] of [[WATER, [700, 260, 160, 160], 'curomo'], [FIRE, [260, 260, 160, 160], 'curomo'], [WATER, [260, 260, 160, 160], 'sindarosa']] as const) {
      const w = duel(att, 'pax');
      terrain(w, stage, [rect]);
      lowHp(w, 0);
      const before = w.state.hp[0];
      expect(of(run(w, 120), K.patchHeal)).toHaveLength(0);
      expect(w.state.hp[0]).toBe(before);
    }
    const intro = createMatch(setup(['curomo'], ['sindarosa']));
    step(intro, IDLE);
    terrain(intro, WATER, [[ARCADE_P1_START_X - 40, 260, 160, 160]]);
    intro.state.hp[0] = (intro.state.maxHp[0] ?? 0) / 2;
    const e = run(intro, 60);
    expect(of(e, K.patchHeal)).toHaveLength(0);
  });
});

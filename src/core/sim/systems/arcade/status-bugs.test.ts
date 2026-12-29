// SIM_VERSION 191: pairs of statuses add up to what each one says (armour, Fade, slows, Bubble guard, venom).
import { describe, expect, it } from 'vitest';
import { METER_BAR, OtKind } from '../../../data/arcade';
import { RACE_SUPERS, SUPER_TIDE_SLOW_TICKS } from '../../../data/arcade-supers';
import { GEM_BUFF_TICKS, GemWater } from '../../../data/gems';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { Cmd } from '../../commands';
import { EventSink, SimEventKind } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_E, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW, EntityFlag, GEM_T, GEM_TEAM_BASE, GemT } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { onProjectileHit, walkSpeed } from '../debuffs';
import { applyBuff, applyTimedStatus, listStatuses, reduceDamage, StatusId } from '../status';
import { applyOt } from './over-time';
import { skipIntro } from './round-testkit';

/** Fighter 0 (`p1`) faces fighter 1 (`victim`), 80 px apart on the water stage; further p1 heroes are its partners. */
function world(victim: string, p1: string[] = ['morblass'], flags: Partial<MatchSetup['flags']> = {}): SimWorld {
  const setup: MatchSetup = {
    simVersion: 0, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, ...flags }, chapter: 1, difficulty: 1,
    p1: p1.map((c) => ({ character: characterId(c), xp: 1 })),
    p2: p1.map((_, i) => ({ character: characterId(i === 0 ? victim : 'pax'), xp: 1 })),
  };
  const w = skipIntro(createMatch(setup, true));
  const s = w.state;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 2;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.patchCount] = 0;
  s.x[0] = 500; s.y[0] = 300; s.x[1] = 580; s.y[1] = 300; s.dir[0] = 0;
  s.hp[1] = 10_000; s.maxHp[1] = 10_000;
  return w;
}
const run = (w: SimWorld, ticks: number, each?: () => void): void => {
  for (let t = 0; t < ticks; t++) { step(w, [0, 0]); each?.(); }
};
const armour = (w: SimWorld, ticks: number): void => { applyTimedStatus(w, 1, StatusId.superArmour, 1, ticks, 0); };
/** The Tide super's slow, as arcade/super.ts applies it: half the victim's current speed. */
const tideSlow = (w: SimWorld): void => {
  applyTimedStatus(w, 1, StatusId.superSlow, 0, SUPER_TIDE_SLOW_TICKS, -(w.state.speed[1] ?? 0) / 2);
};
const ice = (w: SimWorld): void => { onProjectileHit(w, 'ice-blast', 1, 0); };

describe('two armour statuses never make a hero immune', () => {
  it('Rock Armour plus super armour (rokcore)', () => {
    const w = world('rokcore');
    applyBuff(w, 1, 'rock-armour');
    armour(w, RACE_SUPERS['rokcore']?.armourTicks ?? 0);
    expect(reduceDamage(w.state, 1, 100)).toBeGreaterThan(0);
  });
  it('Molten Hide plus super armour (brazgor)', () => {
    const w = world('brazgor');
    applyBuff(w, 1, 'molten-hide');
    armour(w, RACE_SUPERS['brazgor']?.armourTicks ?? 0);
    expect(reduceDamage(w.state, 1, 100)).toBeGreaterThan(0);
  });
  it('the same armour twice (tag entrance, then the button)', () => {
    const w = world('rokcore');
    applyBuff(w, 1, 'rock-armour');
    applyBuff(w, 1, 'rock-armour');
    expect(reduceDamage(w.state, 1, 100)).toBeGreaterThan(0);
  });
});

describe('a second Fade keeps the hero faded until its own end', () => {
  it('a short Super fade ending inside a longer Fade', () => {
    const w = world('echo');
    applyBuff(w, 1, 'fade');
    run(w, 30);
    applyTimedStatus(w, 1, StatusId.translucent, 1, RACE_SUPERS['echo']?.translucentTicks ?? 0, 0);
    run(w, 70);
    expect(listStatuses(w.state, 1).map((x) => x.id)).toEqual([StatusId.translucent]);
    expect((w.state.flags[1] ?? 0) & EntityFlag.translucent).not.toBe(0);
  });
});

describe('slows never stop a hero or walk it backwards', () => {
  it.each([['tide slow alone', false], ['tide slow and Ice Blast', true]])('Adrenaline ends during a %s', (_name, withIce) => {
    const w = world('pax');
    applyBuff(w, 1, 'adrenaline');
    run(w, 120);
    tideSlow(w);
    if (withIce) ice(w);
    run(w, 35);
    const x0 = w.state.x[1] ?? 0;
    for (let t = 0; t < 3; t++) step(w, [0, Cmd.right]);
    expect(w.state.x[1] ?? 0).toBeGreaterThan(x0);
  });
});

describe('one more slow never makes a hero faster', () => {
  it.each(['quarrak', 'abyssor', 'pax'])('Tide on top of Ice Blast on %s', (hero) => {
    const one = world(hero);
    ice(one);
    const both = world(hero);
    tideSlow(both);
    ice(both);
    expect(walkSpeed(both.state, 1)).toBeLessThanOrEqual(walkSpeed(one.state, 1));
    expect(walkSpeed(both.state, 1)).toBeGreaterThan(0);
  });
});

describe('slows give back exactly what they took', () => {
  it.each(['quarrak', 'abyssor'])('tide slow then Ice Blast on %s leaves no speed boost', (hero) => {
    const w = world(hero);
    tideSlow(w);
    ice(w);
    run(w, 200);
    expect(w.state.speed[1]).toBeCloseTo(w.state.baseSpeed[1] ?? 0, 3);
  });
  it('two Ice Blasts on quarrak leave no speed boost', () => {
    const w = world('quarrak');
    ice(w);
    run(w, 10);
    ice(w);
    run(w, 200);
    expect(w.state.speed[1]).toBeCloseTo(w.state.baseSpeed[1] ?? 0, 3);
  });
});

describe('a Bubble guard absorbs the hit with its slow', () => {
  it('Ice Blast on a bubbled water hero', () => {
    const w = world('curomo', ['morblass']);
    const s = w.state;
    s.gems[GEM_TEAM_BASE + GEM_T + GemT.active] = GemWater.bubble + 1;
    s.gems[GEM_TEAM_BASE + GEM_T + GemT.until] = now(s) + GEM_BUFF_TICKS;
    for (let t = 0; t < 200 && s.gems[GEM_TEAM_BASE + GEM_T + GemT.active] !== 0; t++) step(w, [Cmd.primary, 0]);
    expect(s.gems[GEM_TEAM_BASE + GEM_T + GemT.active]).toBe(0);
    expect(s.hp[1]).toBe(10_000);
    expect(listStatuses(s, 1)).toEqual([]);
  });
});

const venom = (w: SimWorld, id: number): void => {
  applyOt(w, new EventSink(now(w.state)), id === 0 ? 1 : 0, id, OtKind.venom);
};

describe('venom halves lifesteal like every other heal', () => {
  /** Health Wispera (fighter 1) takes back with the first Steal Health that lands on fighter 0. */
  function stolen(venomed: boolean): number {
    const w = world('wispera', ['morblass'], { withOverTime: true });
    const s = w.state;
    s.hp[1] = 5_000;
    if (venomed) venom(w, 1);
    for (let t = 0; t < 200; t++) {
      const hp0 = s.hp[0] ?? 0;
      const hp1 = s.hp[1];
      step(w, [0, Cmd.secondary]);
      if ((s.hp[0] ?? 0) < hp0) return s.hp[1] - hp1;
    }
    throw new Error('Steal Health never landed');
  }
  it('Steal Health', () => {
    const plain = stolen(false);
    expect(plain).toBeGreaterThan(0);
    expect(stolen(true)).toBeLessThan(plain * 0.75);
  });
  /** Health Wispera (fighter 0) drains back with Siren Gale, venom pulses added back. */
  function drained(venomed: boolean): number {
    const w = world('pax', ['wispera'], { withOverTime: true });
    const s = w.state;
    s.hp[0] = 5_000; s.maxHp[0] = 10_000;
    s.arcade[ARCADE_TEAM_BASE + ArcadeT.meter] = METER_BAR;
    if (venomed) venom(w, 0);
    let pulses = 0;
    for (let t = 0; t < 500; t++) {
      for (const e of step(w, [t === 0 ? Cmd.super : 0, 0])) {
        if (e.kind === SimEventKind.damage && e['target'] === 0) pulses += e['amount'] ?? 0;
      }
    }
    return s.hp[0] - 5_000 + pulses;
  }
  it('a draining Super (Siren Gale)', () => {
    const plain = drained(false);
    expect(plain).toBeGreaterThan(0);
    expect(drained(true)).toBeLessThan(plain * 0.75);
  });
});

describe('a Bubble guard absorbs the rope', () => {
  it('Entangling Vines on a bubbled water hero', () => {
    const w = world('curomo', ['treenoc']);
    const s = w.state;
    s.gems[GEM_TEAM_BASE + GEM_T + GemT.active] = GemWater.bubble + 1;
    s.gems[GEM_TEAM_BASE + GEM_T + GemT.until] = now(s) + GEM_BUFF_TICKS;
    for (let t = 0; t < 200 && s.gems[GEM_TEAM_BASE + GEM_T + GemT.active] !== 0; t++) step(w, [Cmd.primary, 0]);
    expect(s.gems[GEM_TEAM_BASE + GEM_T + GemT.active]).toBe(0);
    expect(s.arcade[ARCADE_E + ArcadeE.rootUntil] ?? 0).toBeLessThanOrEqual(now(s));
  });
});

describe('a Bubble guard absorbs what rides on a Super', () => {
  /** Casts `hero`'s Super at a bubbled curomo `dx` px east and stops on the tick the bubble is spent. */
  function bubbledSuper(hero: string, dx: number): SimWorld {
    const w = world('curomo', [hero]);
    const s = w.state;
    s.x[1] = 500 + dx;
    s.gems[GEM_TEAM_BASE + GEM_T + GemT.active] = GemWater.bubble + 1;
    s.gems[GEM_TEAM_BASE + GEM_T + GemT.until] = now(s) + GEM_BUFF_TICKS;
    s.arcade[ARCADE_TEAM_BASE + ArcadeT.meter] = METER_BAR;
    for (let t = 0; t < 100 && s.gems[GEM_TEAM_BASE + GEM_T + GemT.active] !== 0; t++) step(w, [t === 0 ? Cmd.super : 0, 0]);
    expect(s.gems[GEM_TEAM_BASE + GEM_T + GemT.active]).toBe(0);
    expect(s.hp[1]).toBe(10_000);
    return w;
  }
  it('the Vortex pull', () => {
    const s = bubbledSuper('cyclonius', 80).state;
    expect([s.arcade[ARCADE_E + ArcadeE.kbVx], s.arcade[ARCADE_E + ArcadeE.kbVy]]).toEqual([0, 0]);
  });
  it('the Quake root', () => {
    const s = bubbledSuper('treenoc', 250).state; // only the last, widest ring reaches that far
    expect(s.arcade[ARCADE_E + ArcadeE.stunUntil] ?? 0).toBeLessThanOrEqual(now(s));
  });
});

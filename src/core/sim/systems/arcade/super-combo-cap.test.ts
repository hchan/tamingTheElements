// Super combo life limit (FUN-DESIGN 2.4, idea super-chain-damage-cap-1227).
import { describe, expect, it } from 'vitest';
import { Q4_ONE, SUPER_COMBO_LIFE_CAP_PM, SUPER_COMBO_LIFE_CAP_TEAM_PM } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { Cmd } from '../../commands';
import { EventSink, SimEventKind, type SimEvent } from '../../events';
import { createMatch } from '../../match';
import { ARCADE_E, ARCADE_TEAM_BASE, ArcadeE, ArcadeT, EntityFlag, EntityKind } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { SUPER_BULLET } from '../ability-info';
import { ABILITY_DEFS, spawnBulletId } from '../projectile';
import { SUPER_DEF, applyArcadeHit } from './hit';
import { skipIntro } from './round-testkit';
import { isStunned } from './stun';

const PLAIN = ABILITY_DEFS.findIndex((d) => d.id === 'wind-cone');
const ICICLES = ABILITY_DEFS.findIndex((d) => d.id === 'icicles');
const MAX = 1000;
const CAP = (MAX * SUPER_COMBO_LIFE_CAP_PM) / 1000;
const TEAM_CAP = (MAX * SUPER_COMBO_LIFE_CAP_TEAM_PM) / 1000;
const STUN_1 = ARCADE_E + ArcadeE.stunUntil;

/** Sindarosa (id 0) against pax (id 1), plus rokcore (id 2) when `foes` is 2; each with `life` of `life`. */
function fight(life = MAX, foes: 1 | 2 = 1): SimWorld {
  const pick = (slug: string) => ({ character: characterId(slug), xp: 1 });
  const w = skipIntro(createMatch({
    simVersion: 8, seed: 3, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [pick('sindarosa')], p2: [pick('pax'), pick('rokcore')].slice(0, foes),
  }));
  const s = w.state;
  [s.x[0], s.y[0], s.dir[0], s.x[1], s.y[1]] = [500, 300, 0, 580, 300];
  for (const id of [1, 2].slice(0, foes)) s.maxHp[id] = s.hp[id] = life;
  return w;
}

const comboDamage = (w: SimWorld): number => (w.state.arcade[ARCADE_TEAM_BASE + ArcadeT.comboDamageQ4] ?? 0) / Q4_ONE;

/** One hit from `source` for `base`; returns its hitConfirmed. */
function hit(w: SimWorld, def: number, base: number, source = 0, victim = 1): SimEvent {
  const sink = new EventSink(0);
  applyArcadeHit(w, sink, source, 0, victim, base, def, 0);
  const ev = sink.events.find((e) => e.kind === SimEventKind.hitConfirmed);
  if (!ev) throw new Error('no hitConfirmed');
  return ev;
}

describe('super combo life limit', () => {
  it('is 650 pm against one hero and 900 pm against a team', () => {
    expect([SUPER_COMBO_LIFE_CAP_PM, SUPER_COMBO_LIFE_CAP_TEAM_PM]).toEqual([650, 900]);
  });

  it('the Super hit that crosses the limit deals the rest, later ones deal 0 but still land, stun and count', () => {
    const w = fight();
    const first = hit(w, SUPER_DEF, 400)['amount'] ?? 0;
    expect(first).toBeGreaterThan(300);
    expect(first).toBeLessThan(CAP);
    expect(hit(w, SUPER_DEF, 400)['amount']).toBeCloseTo(CAP - first, 1);
    expect(hit(w, SUPER_DEF, 400)).toMatchObject({ amount: 0, combo: 3 });
    expect(isStunned(w.state, 1)).toBe(true);
    expect(w.state.hp[1]).toBe(MAX - CAP);
  });

  it('plain hits are never limited, and their damage counts towards the total', () => {
    const w = fight();
    hit(w, PLAIN, 900);
    expect(comboDamage(w)).toBeGreaterThan(CAP);
    expect(hit(w, SUPER_DEF, 100)['amount']).toBe(0);
    expect(hit(w, PLAIN, 20)['amount']).toBeGreaterThan(0);
  });

  it('starts again with the next combo and never reads the ended one', () => {
    const w = fight();
    for (let i = 0; i < 3; i++) hit(w, SUPER_DEF, 400);
    w.state.hp[1] = MAX;
    w.state.arcade[STUN_1] = 0; // free, while the old total is still stored
    expect(comboDamage(w)).toBe(CAP);
    const next = hit(w, SUPER_DEF, 400);
    expect(next).toMatchObject({ combo: 1 });
    expect(next['amount']).toBeGreaterThan(300);
  });

  it("against a team the limit is higher, and a KO'd partner still counts as one", () => {
    for (const partnerDown of [false, true]) {
      const w = fight(MAX, 2);
      if (partnerDown) w.state.flags[2] = (w.state.flags[2] ?? 0) | EntityFlag.dead;
      for (let i = 0; i < 6; i++) hit(w, SUPER_DEF, 400);
      expect(w.state.hp[1]).toBeCloseTo(MAX - TEAM_CAP, 6);
    }
  });

  it('in 1v1 both players get the one-hero limit (free entity slots read as team 0 and are not heroes)', () => {
    const w = fight();
    w.state.maxHp[0] = w.state.hp[0] = MAX;
    const sink = new EventSink(0);
    for (let i = 0; i < 6; i++) applyArcadeHit(w, sink, 1, 1, 0, 400, SUPER_DEF, 0);
    expect(w.state.hp[0]).toBeCloseTo(MAX - CAP, 6);
    for (let i = 0; i < 6; i++) hit(w, SUPER_DEF, 400);
    expect(w.state.hp[1]).toBeCloseTo(MAX - CAP, 6);
  });

  it('is counted per victim: the next hero in does not inherit the total', () => {
    const w = fight(MAX, 2);
    for (let i = 0; i < 6; i++) hit(w, SUPER_DEF, 400);
    expect(hit(w, SUPER_DEF, 400, 0, 2)['amount']).toBeGreaterThan(300);
  });

  it("limits a Super's icicles but not plain icicles or gem shards", () => {
    const amountOf = (superShot: boolean, expire: number): number => {
      const w = fight();
      hit(w, PLAIN, 900);
      const def = ABILITY_DEFS[ICICLES];
      if (!def) throw new Error('no icicles');
      const id = spawnBulletId(w, 0, ICICLES, def, 0);
      expect([w.state.kind[id], w.state.expireTick[id]]).toEqual([EntityKind.projectile, 0]);
      if (superShot) w.state.hitMask[id] = SUPER_BULLET;
      w.state.expireTick[id] = expire;
      return hit(w, ICICLES, 40, id)['amount'] ?? -1;
    };
    expect(amountOf(true, 0)).toBe(0);
    expect(amountOf(false, 0)).toBeGreaterThan(0);
    expect(amountOf(true, 5)).toBeGreaterThan(0);
  });

  /** Damage one whole one-bar Super does, played through `step`; `inCombo` puts a plain hit before it. */
  const oneSuper = (inCombo: boolean, foes: 1 | 2, life: number): number => {
    const w = fight(life, foes);
    const s = w.state;
    s.arcade[ARCADE_TEAM_BASE + ArcadeT.meter] = 1000;
    if (inCombo) {
      hit(w, PLAIN, 10);
      s.arcade[STUN_1] = 40;
    }
    for (let i = 0; i < 90; i++) step(w, [i === 0 ? Cmd.super : 0, 0]);
    return life - (s.hp[1] ?? 0);
  };
  /** A life bar so large that no limit is reached, and a small one that one Super passes 650 pm of without emptying. */
  const BIG = 100_000;
  const SMALL = 200;

  it('a single Super that is the whole combo keeps full damage, even above the limit', () => {
    const full = oneSuper(false, 1, BIG);
    expect(full / SMALL).toBeGreaterThan(0.65);
    expect(oneSuper(false, 1, SMALL)).toBeCloseTo(full, 6);
  });

  it('against one hero, the same Super inside a running combo is limited', () => {
    expect(oneSuper(true, 1, BIG) / SMALL).toBeGreaterThan(0.65);
    expect(oneSuper(true, 1, SMALL)).toBeCloseTo((SMALL * SUPER_COMBO_LIFE_CAP_PM) / 1000, 1); // the total is kept in Q4
  });

  it('against a team, an ordinary combo with one Super is not reduced', () => {
    const full = oneSuper(true, 2, BIG);
    expect(full / 220).toBeGreaterThan(0.65); // above the one-hero limit, so a single limit of 650 pm would cut it
    expect(full / 220).toBeLessThan(0.9);
    expect(oneSuper(true, 2, 220)).toBeCloseTo(full, 6);
  });
});

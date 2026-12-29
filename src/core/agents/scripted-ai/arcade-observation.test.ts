import { describe, expect, it } from 'vitest';
import { HIT_STUN_TICKS, SUPER_COST } from '../../data/arcade';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { Cmd } from '../../sim/commands';
import { hash } from '../../sim/hash';
import { createMatch } from '../../sim/match';
import { ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW, World } from '../../sim/state';
import { allocEntity } from '../../sim/alloc';
import { createObservationView, type ArcadeView, type FighterView } from '../agent';
import { EntityKind } from '../../sim/state';
import { ArcadeTactics } from './arcade';
import { AI_EASY, AI_HARD, AI_NORMAL, ARCADE_AI_COMBO_CAP, ARCADE_AI_KNOBS, ARCADE_AI_REACTION_MIN, ARCADE_AI_REACTION_SPREAD, NO_PLAN, ZONER } from './arcade-ai';
import { SETUP, fighter, view, mem } from './arcade-test-kit';

describe('ObservationView.arcade', () => {
  it('is absent in Classic', () => {
    expect('arcade' in createObservationView(createMatch(SETUP), 0)).toBe(false);
  });

  it('copies the visible Arcade state per side and never changes the world (a fresh match is in the intro, phase 0)', () => {
    const world = createMatch({ ...SETUP, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true } });
    const s = world.state;
    const v0 = createObservationView(world, 0);
    const self = v0.self?.id ?? -1;
    const opp = v0.opponent?.id ?? -1;
    const g = s.arcade[ARCADE_WORLD_BASE + ArcadeW.gameTick] ?? 0;
    const t = (team: number, f: number): number => ARCADE_TEAM_BASE + team * ARCADE_T + f;
    s.arcade[t(0, ArcadeT.meter)] = 1200;
    s.arcade[t(1, ArcadeT.meter)] = 300;
    s.arcade[t(0, ArcadeT.comboHits)] = 2;
    s.arcade[t(0, ArcadeT.superState)] = 9;
    s.arcade[opp * ARCADE_E + ArcadeE.stunUntil] = g + 14;
    s.arcade[self * ARCADE_E + ArcadeE.stunUntil] = g - 3;
    s.arcade[ARCADE_WORLD_BASE + ArcadeW.freezeUntil] = (s.world[World.tick] ?? 0) + 6;
    s.arcade[t(0, ArcadeT.prevCmd)] = Cmd.primary;
    s.arcade[t(0, ArcadeT.pressTick)] = g + 1 - 2;
    s.arcade[self * ARCADE_E + ArcadeE.dashReadyAt] = g + 9;
    s.arcade[opp * ARCADE_E + ArcadeE.weatherReadyAt] = g + 700;
    // An enemy (team 1) projectile and an own one: side 0 sees only the first, side 1 only the second.
    const shot = (team: number, x: number, vx: number): number => {
      const id = allocEntity(s);
      s.kind[id] = EntityKind.projectile;
      s.team[id] = team;
      s.x[id] = x; s.y[id] = 330; s.w[id] = 20; s.h[id] = 20; s.vx[id] = vx;
      return id;
    };
    shot(1, 600, -8);
    shot(0, 300, 8);
    const before = hash(s);
    expect(createObservationView(world, 0).arcade).toEqual({
      meter: 1200, oppMeter: 300, selfStun: 0, oppStun: 14, freeze: 6, combo: 2, oppCombo: 0, superActive: true, superId: 1,
      prevCmd: Cmd.primary, primaryAge: 2, secondaryAge: -1, phase: 0,
      shots: [{ x: 600, y: 330, w: 20, h: 20, vx: -8, vy: 0 }], dashIn: 9, weatherIn: 0, chargeIn: -1, weatherCharge: 0, tagIn: 0, partnerPm: -1, partner2Pm: -1, benchHealIn: -1, selfHero: expect.any(String) as string, selfBlockStun: 0, rocks: [],
      // Next line, both sides (sindarosa, lavax): no Snag slot (-1), fire (elemKind 1), ranged (runAway), nothing used yet (0: ready, no trap), stun break on (runBreak).
  snagSlot: -1, oppGuarding: false, oppRooted: 0, oppRootImmune: 0, traps: [], trapIn: 0, trapCount: 0, fireShot: true, elemKind: 1, elemIn: 0, cleanseIn: 0, selfRooted: 0, selfSlowed: false, oppSuperActive: false, hazard: undefined, runIn: 0, running: false, runAway: true, runBreak: true, gems: [],
    });
    expect(createObservationView(world, 1).arcade).toEqual({
      meter: 300, oppMeter: 1200, selfStun: 14, oppStun: 0, freeze: 6, combo: 0, oppCombo: 2, superActive: false, superId: 2,
      prevCmd: 0, primaryAge: -1, secondaryAge: -1, phase: 0,
      shots: [{ x: 300, y: 330, w: 20, h: 20, vx: 8, vy: 0 }], dashIn: 0, weatherIn: 700, chargeIn: -1, weatherCharge: 0, tagIn: 0, partnerPm: -1, partner2Pm: -1, benchHealIn: -1, selfHero: expect.any(String) as string, selfBlockStun: 0, rocks: [],
  snagSlot: -1, oppGuarding: false, oppRooted: 0, oppRootImmune: 0, traps: [], trapIn: 0, trapCount: 0, fireShot: true, elemKind: 1, elemIn: 0, cleanseIn: 0, selfRooted: 0, selfSlowed: false, oppSuperActive: true, hazard: undefined, runIn: 0, running: false, runAway: true, runBreak: true, gems: [],
    });
    expect(hash(s)).toBe(before);
  });
});

describe('ArcadeTactics: confirms, supers and combo caps', () => {
  const cmd = Cmd.primary | Cmd.left;

  it('returns the Classic command untouched and never seeds its stream without view.arcade', () => {
    const t = new ArcadeTactics();
    for (const tick of [0, 1, 2]) expect(t.apply(view(undefined, tick), cmd)).toBe(cmd);
    expect(t.save()).toEqual({ mem: [-1, 0, -1, 0, NO_PLAN, 0, -1, 0, 0, 0, 0, -1000, 0, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, -1000, 55, 55], rng: null });
  });

  it('leaves the command alone while the opponent is free and nothing threatens (a given Zoner draws nothing)', () => {
    const t = new ArcadeTactics(AI_NORMAL, ZONER);
    expect(t.apply(view({}), cmd)).toBe(cmd);
    expect(t.save()).toEqual({ mem: [-1, 0, -1, 0, NO_PLAN, 0, ZONER, 0, 0, 0, 200, -1000, 0, 500, 0, 0, 0, 0, 0, 100, 0, 0, 0, -1000, 55, 55], rng: null });
    // Easy keeps its bar for a confirm: no free super, no draw.
    const easy = new ArcadeTactics(AI_EASY, ZONER);
    expect(easy.apply(view({ meter: SUPER_COST }), cmd)).toBe(cmd);
    expect(easy.save()).toEqual({ mem: [-1, 0, -1, 0, NO_PLAN, 0, ZONER, 0, 0, 0, 200, -1000, 0, 500, 0, 0, 0, 0, 0, 100, 0, 0, 0, -1000, 0, 55], rng: null });
  });

  it('supers on a confirm with a full bar after its drawn reaction delay, facing the opponent', () => {
    expect(ARCADE_AI_KNOBS[AI_NORMAL].slice(0, 2)).toEqual([ARCADE_AI_REACTION_MIN, ARCADE_AI_REACTION_SPREAD]);
    const t = new ArcadeTactics(AI_NORMAL, ZONER);
    const stunned = { meter: SUPER_COST, oppStun: 20 };
    expect(t.apply(view(stunned, 100), cmd) & Cmd.super).toBe(0);
    const delay = mem(t)[1] ?? 0;
    expect(delay).toBeGreaterThanOrEqual(ARCADE_AI_REACTION_MIN);
    expect(delay).toBeLessThan(ARCADE_AI_REACTION_MIN + ARCADE_AI_REACTION_SPREAD);
    expect(t.apply(view(stunned, 100 + delay - 1), cmd) & Cmd.super).toBe(0);
    expect(t.apply(view(stunned, 100 + delay), cmd)).toBe(Cmd.super | Cmd.right);
  });

  it('a full-bar Normal AI still supers off a medium flinch (SIM_VERSION 117: the stun ticks down while it reacts)', () => {
    const flinch = HIT_STUN_TICKS[1];
    expect(ARCADE_AI_REACTION_MIN).toBeLessThan(flinch);
    let fired = 0;
    for (let seed = 0; seed < 8; seed++) {
      const t = new ArcadeTactics(AI_NORMAL, ZONER);
      let sawSuper = false;
      for (let k = 0; k < flinch; k++) {
        const out = t.apply({ ...view({ meter: SUPER_COST, oppStun: flinch - k }, 100 + k), matchSeed: seed }, cmd);
        if ((out & Cmd.super) !== 0) sawSuper = true;
      }
      if (sawSuper) fired++;
    }
    expect(fired).toBe(6);
  });

  it('does not super without the meter, while stunned, casting, recovering, off the band, or on Easy', () => {
    const late = 100;
    const no = (a: Partial<ArcadeView>, self?: FighterView, opp?: FighterView, level: 0 | 1 | 2 = AI_NORMAL): void => {
      const t = new ArcadeTactics(level, ZONER);
      t.apply(view(a, 0, self, opp), cmd);
      expect(t.apply(view(a, late, self, opp), cmd) & Cmd.super).toBe(0);
    };
    no({ meter: SUPER_COST - 1, oppStun: 20 });
    no({ meter: SUPER_COST, oppStun: 20, selfStun: 3 });
    no({ meter: SUPER_COST, oppStun: 20, superActive: true });
    no({ meter: SUPER_COST, oppStun: 20 }, fighter(200, 300, 1 | 4));
    no({ meter: SUPER_COST, oppStun: 20 }, fighter(200, 300), fighter(700, 600));
    no({ meter: SUPER_COST, oppStun: 20 }, undefined, undefined, AI_EASY);
  });

  it('a new stun is a new confirm with a fresh reaction', () => {
    const t = new ArcadeTactics(AI_NORMAL, ZONER);
    t.apply(view({ oppStun: 5 }, 0), cmd);
    t.apply(view({ oppStun: 0 }, 1), cmd);
    expect(mem(t)[0]).toBe(-1);
    t.apply(view({ oppStun: 9 }, 2), cmd);
    expect(mem(t)[0]).toBe(2);
  });

  it('holds attacks once its combo reaches the level cap (Easy 1, Normal 3, Hard 5), and presses in below it', () => {
    const held = (level: 0 | 1 | 2, combo: number): boolean =>
      new ArcadeTactics(level, ZONER).apply(view({ oppStun: 10, combo }), cmd) === Cmd.left;
    expect([held(AI_EASY, 0), held(AI_EASY, 1)]).toEqual([false, true]);
    expect([held(AI_NORMAL, ARCADE_AI_COMBO_CAP - 1), held(AI_NORMAL, ARCADE_AI_COMBO_CAP)]).toEqual([false, true]);
    expect([held(AI_HARD, 4), held(AI_HARD, 5)]).toEqual([false, true]);
    expect(new ArcadeTactics(AI_NORMAL, ZONER).apply(view({ oppStun: 10, combo: 1 }), Cmd.secondary)).toBe(Cmd.secondary | Cmd.right);
  });
});

import { describe, expect, it } from 'vitest';
import { SUPER_CHORD_TICKS, SUPER_COST } from '../../data/arcade';
import { Cmd } from '../../sim/commands';
import { type AgentState, type ArcadeView, type FighterView } from '../agent';
import { ARCADE_AI_STALE_TICKS, ArcadeTactics, avoidChord } from './arcade';
import { AI_EASY, AI_HARD, AI_NORMAL, ARCADE_AI_DODGE_AT, ARCADE_AI_GUARD_AT, ARCADE_AI_LOOKAHEAD, ARCADE_AI_REACTION_MIN, ARCADE_AI_REACTION_SPREAD, DODGE, GUARD, NO_PLAN, PARRY, RUSHDOWN, TURTLE, ZONER, impactIn, toward } from './arcade-ai';
import { fighter, FREE, view, shotIn, mem } from './arcade-test-kit';

describe('ArcadeTactics: defence, spacing, weather and personality (WP-arcade-ai-personalities)', () => {
  const cmd = Cmd.primary | Cmd.left;
  const threat = (ticks: number): Partial<ArcadeView> => ({ shots: [shotIn(ticks)] });

  /** Tactics whose current threat was first seen at tick 0, with reaction `react` and `plan` acting `at` game ticks before the hit. */
  function planned(plan: number, at: number, react = 0): ArcadeTactics {
    const t = new ArcadeTactics(AI_NORMAL, ZONER);
    t.load({ mem: [-1, 0, 0, react, plan, at, ZONER], rng: null });
    return t;
  }

  it('impactIn gives the game ticks to the first overlap below the bound; toward gives the bits to the opponent', () => {
    const self = fighter(200, 300);
    expect(impactIn(self, shotIn(12), ARCADE_AI_LOOKAHEAD + 1)).toBe(12);
    expect(impactIn(self, shotIn(0), ARCADE_AI_LOOKAHEAD + 1)).toBe(0);
    expect(impactIn(self, shotIn(12), 10)).toBe(10); // not below the bound
    expect(impactIn(self, { ...shotIn(5), vx: 8 }, ARCADE_AI_LOOKAHEAD + 1)).toBe(ARCADE_AI_LOOKAHEAD + 1); // flying away
    expect(impactIn(self, { ...shotIn(5), y: 100 }, ARCADE_AI_LOOKAHEAD + 1)).toBe(ARCADE_AI_LOOKAHEAD + 1); // off the row
    expect(impactIn(self, { x: 500, y: 600, w: 20, h: 20, vx: -8, vy: -8 }, ARCADE_AI_LOOKAHEAD + 1)).toBe(28); // diagonal
    expect(toward(self, fighter(700, 300))).toBe(Cmd.right);
    expect(toward(self, fighter(0, 600))).toBe(Cmd.left | Cmd.down);
    expect(toward(self, fighter(220, 310))).toBe(0);
  });

  it('acts on a planned threat after its reaction, at its distance: parry and guard hold guard, dodge dashes at the opponent', () => {
    const parry = planned(PARRY, 6);
    expect(parry.apply(view(threat(7), 10), cmd)).toBe(cmd);
    expect(parry.apply(view(threat(6), 11), cmd)).toBe(Cmd.guard);
    expect(parry.apply(view(threat(5), 12), cmd)).toBe(Cmd.guard); // held while the threat lasts
    const guard = planned(GUARD, ARCADE_AI_GUARD_AT);
    expect(guard.apply(view(threat(ARCADE_AI_GUARD_AT + 1), 10), cmd)).toBe(cmd);
    expect(guard.apply(view(threat(ARCADE_AI_GUARD_AT), 11), cmd)).toBe(Cmd.guard);
    expect(planned(DODGE, ARCADE_AI_DODGE_AT).apply(view(threat(ARCADE_AI_DODGE_AT), 10), cmd)).toBe(Cmd.dash | Cmd.right);
    // The dash on cooldown: a guard press instead on Easy, the same on Normal and Hard.
    const easyDodge = new ArcadeTactics(AI_EASY, ZONER);
    easyDodge.load({ mem: [-1, 0, 0, 0, DODGE, ARCADE_AI_DODGE_AT, ZONER, 0, 0], rng: null });
    expect(easyDodge.apply(view({ ...threat(ARCADE_AI_DODGE_AT), dashIn: 5 }, 10), cmd)).toBe(Cmd.guard);
    // Not before the reaction delay, not while stunned, nothing without a plan.
    expect(planned(PARRY, 6, 20).apply(view(threat(3), 10), cmd)).toBe(cmd);
    expect(planned(PARRY, 6).apply(view({ ...threat(3), selfStun: 4 }, 10), cmd)).toBe(cmd);
    expect(planned(NO_PLAN, ARCADE_AI_LOOKAHEAD).apply(view(threat(3), 10), cmd)).toBe(cmd);
  });

  it('draws one reaction and one plan per threat, and forgets the threat once no shot will hit', () => {
    const t = new ArcadeTactics(AI_NORMAL, ZONER);
    t.apply(view(threat(30), 5), cmd);
    const seen = mem(t);
    expect(seen[2]).toBe(5);
    expect(seen[3]).toBeGreaterThanOrEqual(ARCADE_AI_REACTION_MIN);
    expect(seen[3]).toBeLessThan(ARCADE_AI_REACTION_MIN + ARCADE_AI_REACTION_SPREAD);
    t.apply(view(threat(29), 6), cmd);
    expect(mem(t)).toEqual([...seen.slice(0, 17), 6, ...seen.slice(18)]); // only the last-threat tick [17] moves
    t.apply(view({ shots: [{ ...shotIn(5), vx: 8 }] }, 7), cmd); // flying away: no threat
    expect(mem(t)[2]).toBe(-1);
  });

  it('plans by personality and level: Easy never plans a parry, Hard reacts more, Turtle guards most, Rushdown dodges', () => {
    const plans = (level: 0 | 1 | 2, style: 0 | 1 | 2): number[] => {
      const counts = [0, 0, 0, 0];
      const t = new ArcadeTactics(level, style);
      for (let i = 0; i < 400; i++) {
        t.apply(view(threat(30), 2 * i, fighter(200, 300), { ...fighter(700, 300), hp: 1000 - i }), cmd); // hp moves: the style is not stale
        const plan = mem(t)[4] ?? NO_PLAN;
        counts[plan] = (counts[plan] ?? 0) + 1;
        t.apply(view({}, 2 * i + 1), cmd);
      }
      return counts;
    };
    const easy = plans(AI_EASY, ZONER);
    const hard = plans(AI_HARD, ZONER);
    expect(easy[PARRY]).toBe(0);
    expect(hard[NO_PLAN] ?? 0).toBeLessThan(easy[NO_PLAN] ?? 0);
    expect(hard[PARRY] ?? 0).toBeGreaterThan(hard[DODGE] ?? 0); // Zoner: parry 500, dodge 300, guard 100 pm
    expect(plans(AI_HARD, TURTLE)[GUARD] ?? 0).toBeGreaterThan(hard[GUARD] ?? 0);
    const rush = plans(AI_HARD, RUSHDOWN);
    expect(rush[DODGE] ?? 0).toBeGreaterThan(rush[PARRY] ?? 0);
  });

  it('a Rushdown dashes in from afar at its level rate, never on cooldown or up close; the others leave spacing to the base AI', () => {
    const count = (t: ArcadeTactics, a: Partial<ArcadeView>, opp?: FighterView): number => {
      let n = 0;
      for (let i = 0; i < 300; i++) {
        const c = t.apply(view(a, i, fighter(200, 300), opp), cmd);
        if ((c & Cmd.dash) !== 0) {
          expect(c & ~Cmd.primary).toBe(Cmd.dash | Cmd.right); // Easy slow fingers may hold the primary press back
          n++;
        }
      }
      return n;
    };
    const hard = count(new ArcadeTactics(AI_HARD, RUSHDOWN), {});
    const easy = count(new ArcadeTactics(AI_EASY, RUSHDOWN), {});
    expect(hard).toBeGreaterThan(easy);
    expect(hard).toBeLessThan(60);
    expect(count(new ArcadeTactics(AI_HARD, RUSHDOWN), { dashIn: 3 })).toBe(0);
    expect(count(new ArcadeTactics(AI_HARD, RUSHDOWN), {}, fighter(400, 300))).toBe(0);
    expect(count(new ArcadeTactics(AI_HARD, ZONER), {})).toBe(0);
    expect(count(new ArcadeTactics(AI_HARD, TURTLE), {})).toBe(0);
  });

  it('anti-stalemate: with no HP change for ARCADE_AI_STALE_TICKS a Zoner or Turtle plays Rushdown (charges from afar); damage restarts the clock', () => {
    const self = fighter(100, 300);
    const far = fighter(700, 300);
    const charges = (t: ArcadeTactics, from: number, to: number, opp = far): number => {
      let n = 0;
      for (let i = from; i < to; i++) if ((t.apply(view({ dashIn: 9, chargeIn: 0 }, i, self, opp), cmd) & Cmd.charge) !== 0) n++;
      return n;
    };
    for (const style of [ZONER, TURTLE] as const) {
      const t = new ArcadeTactics(AI_NORMAL, style); // Normal never charges as a Zoner or Turtle otherwise
      expect(charges(t, 0, ARCADE_AI_STALE_TICKS - 1)).toBe(0);
      expect(charges(t, ARCADE_AI_STALE_TICKS, ARCADE_AI_STALE_TICKS + 50)).toBe(50);
      expect(charges(t, ARCADE_AI_STALE_TICKS + 50, ARCADE_AI_STALE_TICKS + 100, { ...far, hp: 90 })).toBe(0);
    }
  });

  it('Normal and Hard act on almost every threat, Easy on few: the plan draw leaves NO_PLAN rarely', () => {
    const idle = (level: 0 | 1 | 2, style: 0 | 1 | 2): number => {
      let n = 0;
      const t = new ArcadeTactics(level, style);
      for (let i = 0; i < 390; i++) { // 780 ticks: under the 800-tick stage that halves the plan rates
        t.apply(view({ shots: [shotIn(30)], selfStun: 5 }, 2 * i, { ...fighter(200, 300), hp: 1000 - i }), cmd); // each hit (hit-stun) resets the defence fatigue
        if (mem(t)[4] === NO_PLAN) n++;
        t.apply(view({}, 2 * i + 1), cmd);
      }
      return n;
    };
    for (const style of [RUSHDOWN, ZONER, TURTLE] as const) {
      expect(idle(AI_HARD, style)).toBeLessThan(110); // under 29%: the eased Hard row (SIM_VERSION 172) acts on fewer threats, was under 10%
      expect(idle(AI_NORMAL, style)).toBeLessThan(163);
      expect(idle(AI_EASY, style)).toBeGreaterThan(195);
    }
  });

  it('a Rushdown melee hero charges from far away; ranged, close, cooling down and other styles do not', () => {
    const go = (t: ArcadeTactics, a: Partial<ArcadeView>, self = fighter(200, 300)): boolean =>
      (t.apply(view({ dashIn: 9, ...a }, 0, self), cmd) & Cmd.charge) !== 0;
    expect(go(new ArcadeTactics(AI_NORMAL, RUSHDOWN), { chargeIn: 0 })).toBe(true);
    expect(go(new ArcadeTactics(AI_NORMAL, RUSHDOWN), { chargeIn: -1 })).toBe(false);
    expect(go(new ArcadeTactics(AI_NORMAL, RUSHDOWN), { chargeIn: 40 })).toBe(false);
    expect(go(new ArcadeTactics(AI_NORMAL, RUSHDOWN), { chargeIn: 0 }, fighter(600, 300))).toBe(false);
    expect(go(new ArcadeTactics(AI_NORMAL, ZONER), { chargeIn: 0 })).toBe(false);
  });

  it('calls its weather when its element is at a disadvantage, free, ready and unthreatened', () => {
    const t = new ArcadeTactics(AI_NORMAL, ZONER, true);
    expect(t.apply(view({}), cmd)).toBe(cmd | Cmd.weather);
    expect(t.apply(view({ weatherIn: 30 }), cmd)).toBe(cmd);
    // WP-arcade-weather-charge: nothing to cast until the charge is full.
    expect(t.apply(view({ weatherCharge: 999 }), cmd)).toBe(cmd);
    expect(t.apply(view({ weatherCharge: 0 }), cmd)).toBe(cmd);
    expect(t.apply(view({ selfStun: 3 }), cmd)).toBe(cmd);
    expect(t.apply(view(threat(30), 1), cmd)).toBe(cmd);
    expect(new ArcadeTactics(AI_NORMAL, ZONER).apply(view({}), cmd)).toBe(cmd);
  });

  it('draws its personality from the match seed once (Turtle when at an elemental disadvantage) and keeps it', () => {
    const seen = new Set<number>();
    for (let seed = 0; seed < 30; seed++) {
      const t = new ArcadeTactics();
      t.apply({ ...view({}), matchSeed: seed }, cmd);
      const style = mem(t)[6] ?? -1;
      t.apply({ ...view({}, 1), matchSeed: seed }, cmd);
      expect(mem(t)[6]).toBe(style);
      seen.add(style);
    }
    expect([...seen].sort((x, y) => x - y)).toEqual([RUSHDOWN, ZONER, TURTLE]);
    const turtle = new ArcadeTactics(AI_NORMAL, undefined, true);
    turtle.apply(view({}), cmd);
    expect(mem(turtle)[6]).toBe(TURTLE);
  });

  it('save/load round-trips through JSON mid-threat: the copy issues the same commands on the same views', () => {
    const views = Array.from({ length: 80 }, (_, i) =>
      view({ shots: i < 40 ? [shotIn(40 - i)] : [], oppStun: i > 50 ? 10 : 0, meter: SUPER_COST, combo: 1 }, i));
    const t = new ArcadeTactics(AI_HARD, undefined, true);
    for (const v of views.slice(0, 20)) t.apply(v, cmd);
    const copy = new ArcadeTactics(AI_HARD, undefined, true);
    copy.load(JSON.parse(JSON.stringify(t.save())) as AgentState);
    for (const v of views.slice(20)) expect(copy.apply(v, cmd)).toBe(t.apply(v, cmd));
    expect(copy.save()).toEqual(t.save());
    copy.load(null);
    expect(copy.save()).toEqual(new ArcadeTactics(AI_HARD).save());
    expect(() => {
      copy.load(7);
    }).toThrow(TypeError);
  });
});

describe('avoidChord (WP-arcade-buffer)', () => {
  const both = Cmd.primary | Cmd.secondary | Cmd.left;
  const bar = { ...FREE, meter: SUPER_COST };

  it('drops the press that would complete a chord, at the window edges', () => {
    expect(avoidChord(bar, both)).toBe(Cmd.primary | Cmd.left);
    expect(avoidChord({ ...bar, primaryAge: SUPER_CHORD_TICKS - 1 }, Cmd.secondary)).toBe(0);
    expect(avoidChord({ ...bar, primaryAge: SUPER_CHORD_TICKS }, Cmd.secondary)).toBe(0);
    expect(avoidChord({ ...bar, primaryAge: SUPER_CHORD_TICKS + 1 }, Cmd.secondary)).toBe(Cmd.secondary);
    expect(avoidChord({ ...bar, secondaryAge: SUPER_CHORD_TICKS }, Cmd.primary)).toBe(0);
    expect(avoidChord({ ...bar, secondaryAge: SUPER_CHORD_TICKS + 1 }, Cmd.primary)).toBe(Cmd.primary);
  });

  it('keeps held buttons, and every press when a chord would not start a super', () => {
    expect(avoidChord({ ...bar, prevCmd: Cmd.secondary, primaryAge: 0 }, Cmd.primary | Cmd.secondary)).toBe(
      Cmd.primary | Cmd.secondary,
    );
    expect(avoidChord({ ...bar, meter: SUPER_COST - 1 }, both)).toBe(both);
    expect(avoidChord({ ...bar, superActive: true }, both)).toBe(both);
  });

  it('ArcadeTactics applies it, but never to its own super', () => {
    expect(new ArcadeTactics(AI_NORMAL, ZONER).apply(view({ meter: SUPER_COST }), both)).toBe(Cmd.primary | Cmd.left);
    const t = new ArcadeTactics(AI_NORMAL, ZONER);
    t.apply(view({ meter: SUPER_COST, oppStun: 20, primaryAge: 0 }, 0), both);
    expect(t.apply(view({ meter: SUPER_COST, oppStun: 20, primaryAge: 0 }, 50), both)).toBe(Cmd.super | Cmd.right);
  });
});

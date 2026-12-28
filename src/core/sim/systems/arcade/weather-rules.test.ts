import { describe, expect, it, vi } from 'vitest';
import { BUFFER_TICKS, COMBO_SCALE_PM, METER_CAST, METER_WEATHER, WEATHER_COOLDOWN_TICKS, GALE_KNOCKBACK_PM, SANDSTORM_SHOT_SPEED_PM, WEATHER_ELEMENTS, WEATHER_PM, WEATHER_RECOVERY_TICKS, WEATHER_TICKS, Weather } from '../../../data/arcade';
import type { Element } from '../../../data/elements';
import { computeDamage } from '../../../rules/damage';
import { now } from '../../clock';
import { Cmd, inputMaskFor } from '../../commands';
import { EventSink, SimEventKind, type SimEvent } from '../../events';
import { ArcadeE, ArcadeT, ArcadeW, cooldownIdx, EntityFlag, EntityKind, MAX_ENTITIES } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { applyArcadeHit } from './hit';
import { canAct } from './stun';
import { weatherDamage } from './weather';
import { W, E, T, AW, of, slot, RACE, ELS, duel, until, racePm, refill } from './weather-testkit';

// The numbers here are about their own rule, not the hour: day phase damage (tested in luminance-*.test.ts) is off.
vi.mock('./luminance', (orig) => orig<typeof import('./luminance')>().then((m) => ({ ...m, LUMINANCE_SIM_ON: false })));

describe('weather table (FUN-DESIGN 2.14)', () => {
  it('has the design numbers', () => {
    expect([WEATHER_PM, WEATHER_TICKS, WEATHER_COOLDOWN_TICKS, WEATHER_RECOVERY_TICKS, METER_WEATHER]).toEqual([1200, 500, 50, 16, 50]);
    expect(Weather).toEqual({ none: 0, sun: 1, rain: 2, sandstorm: 3, gale: 4, eclipse: 5 });
    expect(WEATHER_ELEMENTS).toEqual([['fire', 'water'], ['water', 'fire'], ['earth', 'air'], ['air', 'earth'], ['void', null]]);
  });

  it('pins the secondary effect numbers (v123)', () => {
    expect([SANDSTORM_SHOT_SPEED_PM, GALE_KNOCKBACK_PM]).toEqual([900, 1100]);
  });

  it('Cmd.weather is bit 14, Arcade only', () => {
    expect(W).toBe(1 << 14);
    expect(inputMaskFor({ rulesetArcade: false }) & W).toBe(0);
    expect(inputMaskFor({ rulesetArcade: true }) & W).toBe(W);
  });
});

describe('damage modifier (rule: favoured x1.2, counter /1.2, after the chart, before combo scaling)', () => {
  const setWeather = (w: SimWorld, kind: number): void => {
    w.state.arcade[AW(ArcadeW.weather)] = kind;
    w.state.arcade[AW(ArcadeW.weatherUntil)] = kind === 0 ? 0 : now(w.state) + 100;
  };
  /** Exact expected factor of an `att` attacker's damage under weather `kind`. */
  const factor = (kind: number, att: Element, raw: number): number => {
    const row = WEATHER_ELEMENTS[kind - 1];
    return row?.[0] === att ? (raw * 1200) / 1000 : row?.[1] === att ? (raw * 1000) / 1200 : raw;
  };

  it('weatherDamage: every weather against every attacker element', () => {
    const w = duel();
    const expected: Record<number, Partial<Record<Element, number>>> = {
      [Weather.none]: {},
      [Weather.sun]: { fire: 120, water: 100 / 1.2 },
      [Weather.rain]: { water: 120, fire: 100 / 1.2 },
      [Weather.sandstorm]: { earth: 120, air: 100 / 1.2 },
      [Weather.gale]: { air: 120, earth: 100 / 1.2 },
      [Weather.eclipse]: { void: 120 },
    };
    for (let kind = 0; kind <= 5; kind++) {
      setWeather(w, kind);
      for (const el of ELS) {
        const got = weatherDamage(w.state, 100, el);
        expect(got).toBeCloseTo(expected[kind]?.[el] ?? 100, 12);
        expect(got).toBe(factor(kind, el, 100));
      }
    }
  });

  it('every attacker/defender element pair under every weather: the hit is the chart damage times the weather factor', () => {
    for (const att of ELS) {
      for (const def of ELS) {
        for (let kind = 0; kind <= 5; kind++) {
          const w = duel(RACE[att], RACE[def]);
          const s = w.state;
          setWeather(w, kind);
          const raw = computeDamage({ base: 10, attackerMult: s.dmgMult[0] ?? 1, attEl: att, defEl: def, defReductionPct: 0 });
          const sink = new EventSink(0);
          applyArcadeHit(w, sink, 0, 0, 1, 10, 0, 0);
          expect(of(sink.events, SimEventKind.damage)[0]?.['amount'], `${att} on ${def}, weather ${String(kind)}`).toBe(
            racePm(RACE[att], factor(kind, att, raw)),
          );
        }
      }
    }
  });

  it('applies before the race pm and the combo scale: hit 3 under Sun is ((raw * 1200 / 1000) * pm / 1000) * 900 / 1000', () => {
    const w = duel('sindarosa', 'pax');
    const s = w.state;
    setWeather(w, Weather.sun);
    s.arcade[E(1, ArcadeE.stunUntil)] = now(s) + 50;
    s.arcade[T(0, ArcadeT.comboHits)] = 2;
    const raw = computeDamage({ base: 40, attackerMult: s.dmgMult[0] ?? 1, attEl: 'fire', defEl: 'earth', defReductionPct: 0 });
    const sink = new EventSink(0);
    applyArcadeHit(w, sink, 0, 0, 1, 40, 0, 0);
    expect(of(sink.events, SimEventKind.hitConfirmed)[0]).toMatchObject({ combo: 3, scalePm: COMBO_SCALE_PM[2] });
    expect(of(sink.events, SimEventKind.damage)[0]?.['amount']).toBe((racePm('sindarosa', (raw * 1200) / 1000) * 900) / 1000);
  });

  it('never changes who wins a mirror: both sides of a mirror take the same factor', () => {
    for (const el of ELS) {
      for (let kind = 0; kind <= 5; kind++) {
        const amounts = [0, 1].map((attacker) => {
          const w = duel(RACE[el], RACE[el]);
          setWeather(w, kind);
          const sink = new EventSink(0);
          applyArcadeHit(w, sink, attacker, attacker, 1 - attacker, 20, 0, 0);
          return of(sink.events, SimEventKind.damage)[0]?.['amount'];
        });
        expect(amounts[0]).toBe(amounts[1]);
      }
    }
  });
});

describe('cast (rule: element weather, 500 ticks, +50 meter, medium recovery)', () => {
  it('each element calls its own weather: fire Sun, water Rain, earth Sandstorm, air Gale, void Eclipse', () => {
    const expected: Record<Element, number> = {
      fire: Weather.sun, water: Weather.rain, earth: Weather.sandstorm, air: Weather.gale, void: Weather.eclipse,
    };
    for (const el of ELS) {
      const ev = step(duel(RACE[el], 'curomo'), [W, 0]);
      expect(of(ev, SimEventKind.weatherChanged)).toMatchObject([{ sourceId: 0, weather: expected[el], prev: 0, team: 0 }]);
    }
  });

  it('sets the slot for WEATHER_TICKS, books the cooldown and gains METER_WEATHER', () => {
    const w = duel();
    const s = w.state;
    const g = now(s);
    const ev = step(w, [W, 0]);
    expect(of(ev, SimEventKind.weatherChanged)).toMatchObject([{ weather: Weather.sun, prev: Weather.none, team: 0 }]);
    expect(slot(w)).toEqual([Weather.sun, g + WEATHER_TICKS, 0]);
    expect(s.arcade[E(0, ArcadeE.weatherReadyAt)]).toBe(g + WEATHER_COOLDOWN_TICKS);
    expect(s.arcade[T(0, ArcadeT.meter)]).toBe(METER_WEATHER);
    expect(METER_WEATHER).toBeGreaterThan(METER_CAST);
  });

  it('recovery: the caster cannot move or cast for WEATHER_RECOVERY_TICKS game ticks', () => {
    const w = duel();
    const s = w.state;
    const g = now(s);
    step(w, [W, 0]);
    until(w, g + WEATHER_RECOVERY_TICKS - 1, Cmd.right);
    expect(s.x[0]).toBe(300);
    expect(canAct(w, 0)).toBe(false);
    step(w, [Cmd.right, 0]);
    expect(now(s)).toBe(g + WEATHER_RECOVERY_TICKS);
    expect(canAct(w, 0)).toBe(true);
    step(w, [Cmd.right, 0]);
    expect(s.x[0]).toBeGreaterThan(300);
  });

  it('a hit during the recovery is a counter hit', () => {
    const w = duel('pax', 'sindarosa');
    const s = w.state;
    step(w, [W, 0]);
    s.abil[cooldownIdx(1, 0)] = 0;
    const g = now(s);
    step(w, [0, Cmd.primary]);
    for (let id = 0; id < MAX_ENTITIES; id++) {
      if (s.kind[id] !== EntityKind.projectile || ((s.flags[id] ?? 0) & EntityFlag.alive) === 0 || s.spawnTick[id] !== g) continue;
      s.x[id] = (s.x[0] ?? 0) + 40 - (s.vx[id] ?? 0);
      s.y[id] = (s.y[0] ?? 0) + 30;
    }
    expect(of(step(w, [0, 0]), SimEventKind.hitConfirmed)).toMatchObject([{ target: 0, counter: 1 }]);
    expect(now(s)).toBeLessThan(g + WEATHER_RECOVERY_TICKS);
  });

  it('no cast while stunned, guarding or outside the fight', () => {
    const stunned = duel();
    stunned.state.arcade[E(0, ArcadeE.stunUntil)] = now(stunned.state) + 20;
    expect(of(step(stunned, [W, 0]), SimEventKind.weatherChanged)).toEqual([]);
    const guarding = duel();
    expect(of(step(guarding, [W | Cmd.guard, 0]), SimEventKind.weatherChanged)).toEqual([]);
    const intro = duel('sindarosa', 'curomo', true, true);
    expect(of(step(intro, [W, 0]), SimEventKind.weatherChanged)).toEqual([]);
  });

  it('a press that cannot cast is buffered BUFFER_TICKS game ticks', () => {
    // Stunned through game tick g + BUFFER_TICKS - 1: the press at g casts at g + BUFFER_TICKS (age BUFFER_TICKS).
    const w = duel();
    const g = now(w.state);
    w.state.arcade[E(0, ArcadeE.stunUntil)] = g + BUFFER_TICKS;
    expect(of(step(w, [W, 0]), SimEventKind.weatherChanged)).toEqual([]);
    expect(of(until(w, g + BUFFER_TICKS + 1), SimEventKind.weatherChanged)).toMatchObject([{ weather: Weather.sun }]);
    expect(w.state.arcade[E(0, ArcadeE.weatherReadyAt)]).toBe(g + BUFFER_TICKS + WEATHER_COOLDOWN_TICKS);
    // One tick longer and the press ages out: no cast.
    const late = duel();
    late.state.arcade[E(0, ArcadeE.stunUntil)] = g + BUFFER_TICKS + 1;
    step(late, [W, 0]);
    expect(of(until(late, g + 3 * BUFFER_TICKS), SimEventKind.weatherChanged)).toEqual([]);
  });
});

describe('duration and lockout (rule: 500 ticks, 50-tick lockout)', () => {
  it('ends exactly WEATHER_TICKS game ticks after the cast with weatherEnded', () => {
    const w = duel();
    const g = now(w.state);
    step(w, [W, 0]);
    expect(of(until(w, g + WEATHER_TICKS), SimEventKind.weatherEnded)).toEqual([]);
    expect(weatherDamage(w.state, 100, 'fire')).toBe(120);
    expect(of(step(w, [0, 0]), SimEventKind.weatherEnded)).toMatchObject([{ weather: Weather.sun }]);
    expect(slot(w)).toEqual([0, 0, 0]);
    expect(weatherDamage(w.state, 100, 'fire')).toBe(100);
  });

  it('the next cast is ready WEATHER_COOLDOWN_TICKS after the last one, not a tick sooner', () => {
    const w = duel();
    const g = now(w.state);
    step(w, [W, 0]);
    refill(w);
    // A press BUFFER_TICKS + 1 before the cooldown runs out ages out of the buffer: no cast.
    until(w, g + WEATHER_COOLDOWN_TICKS - BUFFER_TICKS - 1);
    expect(of([...step(w, [W, 0]), ...until(w, g + WEATHER_COOLDOWN_TICKS + 4)], SimEventKind.weatherChanged)).toEqual([]);
    const b = duel();
    step(b, [W, 0]);
    refill(b);
    until(b, g + WEATHER_COOLDOWN_TICKS - 1);
    // Pressed one tick early: refused that tick, then cast from the buffer on the first ready tick.
    expect(of(step(b, [W, 0]), SimEventKind.weatherChanged)).toEqual([]);
    expect(of(step(b, [W, 0]), SimEventKind.weatherChanged)).toMatchObject([{ weather: Weather.sun, prev: Weather.sun }]);
    expect(b.state.arcade[E(0, ArcadeE.weatherReadyAt)]).toBe(g + 2 * WEATHER_COOLDOWN_TICKS);
  });
});

describe('replace and refresh (rule: a new weather replaces, the same one only refreshes)', () => {
  it('a different weather replaces the old one at once, with a fresh timer and owner, no weatherEnded', () => {
    const w = duel('sindarosa', 'curomo');
    const g = now(w.state);
    step(w, [W, 0]);
    until(w, g + 10);
    const ev = step(w, [0, W]);
    expect(of(ev, SimEventKind.weatherChanged)).toMatchObject([{ sourceId: 1, weather: Weather.rain, prev: Weather.sun, team: 1 }]);
    expect(of(ev, SimEventKind.weatherEnded)).toEqual([]);
    expect(slot(w)).toEqual([Weather.rain, g + 10 + WEATHER_TICKS, 1]);
    expect(of(until(w, g + 10 + WEATHER_TICKS), SimEventKind.weatherEnded)).toEqual([]);
    expect(of(step(w, [0, 0]), SimEventKind.weatherEnded)).toMatchObject([{ weather: Weather.rain }]);
  });

  it('the same weather only refreshes the timer (no stacking): the factor stays x1.2', () => {
    const w = duel('sindarosa', 'lavax');
    const g = now(w.state);
    step(w, [W, 0]);
    until(w, g + 100);
    const ev = step(w, [0, W]);
    expect(of(ev, SimEventKind.weatherChanged)).toMatchObject([{ weather: Weather.sun, prev: Weather.sun, team: 1 }]);
    expect(slot(w)).toEqual([Weather.sun, g + 100 + WEATHER_TICKS, 1]);
    expect(weatherDamage(w.state, 100, 'fire')).toBe(120);
  });

  it('two casts on one tick: team 0 first, so team 1 replaces it', () => {
    const w = duel('sindarosa', 'curomo');
    const ev = of(step(w, [W, W]), SimEventKind.weatherChanged);
    expect(ev).toMatchObject([{ weather: Weather.sun, prev: 0, team: 0 }, { weather: Weather.rain, prev: Weather.sun, team: 1 }]);
    expect(slot(w)[0]).toBe(Weather.rain);
  });
});

describe('round reset', () => {
  it('ends the weather (weatherEnded before roundStarted) and clears every weather cooldown', () => {
    const w = duel('sindarosa', 'curomo');
    const s = w.state;
    step(w, [W, W]);
    s.hp[1] = 0;
    const ev: SimEvent[] = [];
    for (let i = 0; i < 400 && !ev.some((e) => e.kind === SimEventKind.roundStarted); i++) ev.push(...step(w, [0, 0]));
    const kinds = ev.filter((e) => e.kind === SimEventKind.weatherEnded || e.kind === SimEventKind.roundStarted);
    expect(kinds).toMatchObject([{ kind: SimEventKind.weatherEnded, weather: Weather.rain }, { kind: SimEventKind.roundStarted, round: 2 }]);
    expect(slot(w)).toEqual([0, 0, 0]);
    expect([s.arcade[E(0, ArcadeE.weatherReadyAt)], s.arcade[E(1, ArcadeE.weatherReadyAt)]]).toEqual([0, 0]);
  });
});


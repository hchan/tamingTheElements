import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { WEATHER_CHARGE_CAST, WEATHER_CHARGE_FULL, WEATHER_CHARGE_STEP, WEATHER_COOLDOWN_TICKS, WEATHER_ELEMENTS, WEATHER_RANGED_KINDS, WEATHER_TICKS, Weather } from '../../../data/arcade';
import { ALL_ABILITIES } from '../../../data/abilities-all';
import { CHARACTERS } from '../../../data/characters';
import { heroStyleOf } from '../../../data/hero-style';
import { now } from '../../clock';
import { Cmd } from '../../commands';
import { SimEventKind, type SimEvent } from '../../events';
import { hash } from '../../hash';
import { createSnapshotBuf, restore, snapshot } from '../../snapshot';
import { ArcadeE, ArcadeT } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { RANGED } from './meter';
import { W, E, T, of, slot, duel, until } from './weather-testkit';

describe('weather charge (owner rule 2026-11-10, WP-arcade-weather-charge)', () => {
  const charge = (w: SimWorld, team: number): number => w.state.arcade[T(team, ArcadeT.weatherCharge)] ?? 0;
  const setCharge = (w: SimWorld, team: number, v: number): void => {
    w.state.arcade[T(team, ArcadeT.weatherCharge)] = v;
  };
  /** A duel whose charges start empty (sindarosa, ranged, is team 0; curomo, melee, team 1). */
  const empty = (p1 = 'sindarosa', p2 = 'curomo'): SimWorld => {
    const w = duel(p1, p2);
    setCharge(w, 0, 0);
    setCharge(w, 1, 0);
    return w;
  };

  it('has the design numbers and the ranged kinds', () => {
    expect([WEATHER_CHARGE_FULL, WEATHER_CHARGE_CAST, WEATHER_CHARGE_STEP, WEATHER_COOLDOWN_TICKS]).toEqual([1000, 30, 4, 50]);
    expect(WEATHER_RANGED_KINDS).toEqual(['range', 'omni']);
  });

  it('a hero is ranged exactly when HERO_STYLE says so; a character with no style by its primary ability kind', () => {
    const kinds = ALL_ABILITIES;
    CHARACTERS.forEach((c, i) => {
      const style = heroStyleOf(c.id);
      const kind = kinds.find((d) => d.id === c.abilities[0])?.kind ?? '';
      expect(RANGED[i] === 1, c.id).toBe(style === undefined ? WEATHER_RANGED_KINDS.includes(kind) : style === 'ranged');
    });
    const byId = (id: string): number => RANGED[CHARACTERS.findIndex((c) => c.id === id)] ?? -1;
    expect([byId('sindarosa'), byId('cyclonius'), byId('fiara'), byId('curomo'), byId('treenoc'), byId('pax'), byId('wispera')]).toEqual([1, 1, 1, 0, 0, 0, 0]);
  });

  it('starts empty, and weather does nothing until the charge is full', () => {
    const w = empty();
    expect([charge(w, 0), charge(w, 1)]).toEqual([0, 0]);
    expect(of(until(w, now(w.state) + 60, W, W), SimEventKind.weatherChanged)).toEqual([]);
    expect(slot(w)).toEqual([0, 0, 0]);
    setCharge(w, 0, WEATHER_CHARGE_FULL - 1);
    expect(of(until(w, now(w.state) + 10, W, 0), SimEventKind.weatherChanged)).toEqual([]);
    setCharge(w, 0, WEATHER_CHARGE_FULL);
    step(w, [0, 0]);
    expect(of(step(w, [W, 0]), SimEventKind.weatherChanged)).toMatchObject([{ weather: Weather.sun, team: 0 }]);
  });

  it('a cast spends the whole charge and books only the lockout', () => {
    const w = empty();
    const g = now(w.state);
    setCharge(w, 0, WEATHER_CHARGE_FULL);
    setCharge(w, 1, 500);
    step(w, [W, 0]);
    expect([charge(w, 0), charge(w, 1)]).toEqual([0, 500]);
    expect(w.state.arcade[E(0, ArcadeE.weatherReadyAt)]).toBe(g + WEATHER_COOLDOWN_TICKS);
  });

  it('a held key casts once: the charge is gone and the lockout holds', () => {
    const w = empty();
    setCharge(w, 0, WEATHER_CHARGE_FULL);
    expect(of(until(w, now(w.state) + 200, W, 0), SimEventKind.weatherChanged)).toHaveLength(1);
  });

  it('a ranged hero gains WEATHER_CHARGE_CAST per primary and per secondary cast, and nothing from walking', () => {
    const w = empty();
    step(w, [Cmd.primary, 0]);
    expect(charge(w, 0)).toBe(WEATHER_CHARGE_CAST);
    until(w, now(w.state) + 60);
    step(w, [Cmd.secondary, 0]);
    expect(charge(w, 0)).toBe(2 * WEATHER_CHARGE_CAST);
    const walker = empty();
    for (let i = 0; i < 20; i++) step(walker, [Cmd.left, 0]);
    expect(charge(walker, 0)).toBe(0);
  });

  it('a melee-class hero gains WEATHER_CHARGE_STEP per walked tick, nothing idle or from casting', () => {
    const w = empty();
    for (let i = 0; i < 10; i++) step(w, [0, 0]);
    expect(charge(w, 1)).toBe(0);
    for (let i = 0; i < 10; i++) step(w, [0, Cmd.left | Cmd.up]);
    expect(charge(w, 1)).toBe(10 * WEATHER_CHARGE_STEP);
    step(w, [0, Cmd.primary]);
    until(w, now(w.state) + 60);
    step(w, [0, Cmd.secondary]);
    expect(charge(w, 1)).toBe(10 * WEATHER_CHARGE_STEP);
  });

  it('a tick blocked by a wall charges nothing, and the charge caps at WEATHER_CHARGE_FULL', () => {
    const w = empty('sindarosa', 'pax');
    w.state.x[1] = w.arena.x + w.arena.w - (w.state.w[1] ?? 0);
    for (let i = 0; i < 5; i++) step(w, [0, Cmd.right]);
    expect(charge(w, 1)).toBe(0);
    setCharge(w, 1, WEATHER_CHARGE_FULL - 1);
    step(w, [0, Cmd.left]);
    step(w, [0, Cmd.left]);
    expect(charge(w, 1)).toBe(WEATHER_CHARGE_FULL);
  });

  it('the round reset empties both charges', () => {
    const w = duel('sindarosa', 'curomo');
    w.state.hp[1] = 0;
    const ev: SimEvent[] = [];
    for (let i = 0; i < 400 && !ev.some((e) => e.kind === SimEventKind.roundStarted); i++) ev.push(...step(w, [0, 0]));
    expect(of(ev, SimEventKind.roundStarted)).toHaveLength(1);
    expect([charge(w, 0), charge(w, 1)]).toEqual([0, 0]);
  });

  it('Classic has no charge block and never reads one', () => {
    const w = duel('sindarosa', 'curomo', false);
    for (let i = 0; i < 10; i++) step(w, [Cmd.left | Cmd.primary, Cmd.left]);
    expect(w.state.arcade.length).toBe(0);
  });

  it('property: the charge stays in 0..FULL and only moves by a cast gain, a step gain, a spend or a reset', () => {
    const race = fc.constantFrom(...CHARACTERS.filter((c) => c.id !== 'eternal-void').map((c) => c.id));
    const cmd = fc.integer({ min: 0, max: 0x3f | W });
    fc.assert(
      fc.property(race, race, fc.array(fc.tuple(cmd, cmd), { minLength: 1, maxLength: 400 }), (p1, p2, inputs) => {
        const w = empty(p1, p2);
        w.state.hp[0] = 10_000;
        w.state.hp[1] = 10_000;
        for (const [a, b] of inputs) {
          const before = [charge(w, 0), charge(w, 1)];
          step(w, [a, b]);
          for (const team of [0, 1]) {
            const now_ = charge(w, team);
            const was = before[team] ?? 0;
            expect(now_).toBeGreaterThanOrEqual(0);
            expect(now_).toBeLessThanOrEqual(WEATHER_CHARGE_FULL);
            // Up by at most a cast and a step in one tick (a tag swap casts too), or down to 0 (a spend or a reset).
            if (now_ !== was && now_ !== 0) expect(now_ - was).toBeGreaterThan(0);
            expect(now_ - was).toBeLessThanOrEqual(2 * WEATHER_CHARGE_CAST + WEATHER_CHARGE_STEP);
          }
        }
      }),
      { numRuns: 40, seed: 0xc4a96e },
    );
  });
});

describe('Classic', () => {
  it('ignores the weather bit', () => {
    const a = duel('sindarosa', 'curomo', false);
    const b = duel('sindarosa', 'curomo', false);
    for (const c of [W, W | Cmd.right, Cmd.primary | W, 0, W]) {
      const kinds = step(a, [c, c]).map((e) => e.kind);
      step(b, [c & ~W, c & ~W]);
      expect(hash(a.state)).toBe(hash(b.state));
      expect(kinds.some((k) => k >= 40)).toBe(false);
    }
  });
});

describe('weather properties', () => {
  const race = fc.constantFrom(...CHARACTERS.filter((c) => c.id !== 'eternal-void').map((c) => c.id));
  const cmd = fc.tuple(fc.integer({ min: 0, max: 0x3f }), fc.boolean()).map(([c, x]) => c | (x ? W : 0));
  const runs = fc
    .array(fc.tuple(fc.integer({ min: 1, max: 120 }), cmd, cmd), { minLength: 1, maxLength: 30 })
    .map((rs) => rs.flatMap(([k, p, q]) => Array.from({ length: k }, (_, i): [number, number] => [i === 0 ? p : p & ~W, i === 0 ? q : q & ~W])));

  it('the slot, timers and cooldowns obey the rules, and re-simulate to identical hashes after a snapshot restore', () => {
    let casts = 0;
    let replaced = 0;
    let ended = 0;
    fc.assert(
      fc.property(race, race, runs, fc.nat(), (p1, p2, inputs, cut) => {
        const make = (): SimWorld => {
          const w = duel(p1, p2);
          w.state.hp[0] = 10_000;
          w.state.hp[1] = 10_000;
          return w;
        };
        const world = make();
        const s = world.state;
        const lastCast = [-WEATHER_COOLDOWN_TICKS, -WEATHER_COOLDOWN_TICKS];
        const hashes: number[] = [];
        // Snapshot after k steps on the same run (instead of re-simulating a second world up to k): the restore below
        // then rewinds the diverged end state, which is the stricter direction.
        const k = cut % inputs.length;
        const buf = createSnapshotBuf(s);
        if (k === 0) snapshot(s, buf);
        let stepNo = 0;
        for (const [p, q] of inputs) {
          if (stepNo++ === k && k > 0) snapshot(s, buf);
          const g = now(s);
          const before = slot(world);
          const evs = step(world, [p, q]);
          hashes.push(hash(s));
          const [kind = 0, end = 0, team = 0] = slot(world);
          if (kind === 0) expect([end, team]).toEqual([0, 0]);
          else {
            expect(kind).toBeLessThanOrEqual(Weather.eclipse);
            expect(end - now(s)).toBeGreaterThanOrEqual(0);
            expect(end - now(s)).toBeLessThan(WEATHER_TICKS);
          }
          let prev = before[0];
          for (const e of evs) {
            if (e.kind === SimEventKind.weatherEnded) {
              ended++;
              expect(e['weather']).toBe(prev);
              expect(before[1]).toBe(g);
              prev = 0;
            }
            if (e.kind !== SimEventKind.weatherChanged) continue;
            casts++;
            if (e['prev'] !== 0 && e['prev'] !== e['weather']) replaced++;
            expect(e['prev']).toBe(prev);
            const caster = e.sourceId;
            const el = CHARACTERS[s.defId[caster] ?? 0]?.element;
            expect(e['weather']).toBe(WEATHER_ELEMENTS.findIndex((r) => r[0] === el) + 1);
            expect(g - (lastCast[caster] ?? 0)).toBeGreaterThanOrEqual(WEATHER_COOLDOWN_TICKS);
            lastCast[caster] = g;
            expect(s.arcade[E(caster, ArcadeE.weatherReadyAt)]).toBe(g + WEATHER_COOLDOWN_TICKS);
            prev = e['weather'] ?? 0;
          }
          expect(kind).toBe(prev);
        }
        restore(s, buf);
        const again = world;
        const rest = inputs.slice(k).map(([p, q]) => {
          step(again, [p, q]);
          return hash(again.state);
        });
        expect(rest).toEqual(hashes.slice(k));
      }),
      { numRuns: 60, seed: 0x3ea7 },
    );
    expect(casts).toBeGreaterThan(40);
    expect(replaced).toBeGreaterThan(5);
    expect(ended).toBeGreaterThan(5);
  });
});

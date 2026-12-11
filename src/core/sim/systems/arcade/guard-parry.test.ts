import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  BLOCK_STUN_TICKS, BUFFER_TICKS, GUARD_MAX, HitStopCause, METER_BAR, METER_PARRY, PARRY_HIT_STOP_TICKS,
  PARRY_LOCK_TICKS, PARRY_STUN_TICKS, PARRY_TICKS,
} from '../../../data/arcade';
import { LEGACY_CHARACTERS } from '../../../data/characters';
import { now } from '../../clock';
import { Cmd } from '../../commands';
import { SimEventKind, type SimEvent } from '../../events';
import { hash } from '../../hash';
import { createSnapshotBuf, restore, snapshot } from '../../snapshot';
import { ArcadeE, ArcadeT, countIdx } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { E, G, LATE, T, duel, edges, landAt, of, shoot, until } from './guard-testkit';

describe('parry (rule: a guard press up to 8 ticks before a hit; no damage, 10 ticks of hit-stop, +150 meter)', () => {
  it('parries a hit landing 2..8 game ticks after the press, not 9 (edges 7, 8, 9)', () => {
    for (const k of [2, ...edges(PARRY_TICKS)]) {
      const world = duel();
      const s = world.state;
      const p = now(s) + 2;
      until(world, p);
      step(world, [G, 0]);
      const ev = landAt(world, p + k);
      expect([k, of(ev, SimEventKind.parried).length]).toEqual([k, k <= PARRY_TICKS ? 1 : 0]);
      // A whiff (guard released) is an ordinary hit.
      expect([k, of(ev, SimEventKind.hitConfirmed).length]).toEqual([k, k <= PARRY_TICKS ? 0 : 1]);
    }
  });

  it('a press on the hit tick parries it', () => {
    const world = duel();
    const g = now(world.state) + 2;
    until(world, g - 1);
    shoot(world);
    expect(of(step(world, [G, 0]), SimEventKind.parried)).toHaveLength(1);
  });

  it('reflects a projectile: no damage, parry hit-stop, +150 meter, and it flies back for the parrier', () => {
    const world = duel('sindarosa', 'sindarosa');
    const s = world.state;
    const hp = s.hp[0] ?? 0;
    const g = now(s) + 2;
    until(world, g - 1);
    const b = shoot(world);
    const vx = s.vx[b] ?? 0;
    expect(s.abil[countIdx(1, 0)]).toBe(1);
    const ev = step(world, [G, 0]);
    expect(ev.map((e) => e.kind)).toEqual([SimEventKind.parried, SimEventKind.hitStop]);
    expect(ev[0]).toMatchObject({ sourceId: b, target: 0, attacker: 1, reflected: 1 });
    expect(ev[1]).toMatchObject({ ticks: PARRY_HIT_STOP_TICKS, cause: HitStopCause.parry });
    expect(s.hp[0]).toBe(hp);
    expect(s.arcade[T(0, ArcadeT.meter)]).toBe(METER_PARRY);
    expect([s.team[b], s.owner[b], s.vx[b], s.dir[b]]).toEqual([0, 0, -vx, 0]);
    // The active count moves to the parrier (same race here): the shooter can fire it again, the parrier holds it.
    expect([s.abil[countIdx(1, 0)], s.abil[countIdx(0, 0)]]).toEqual([0, 1]);
    // The parry closes the window and clears the whiff lock.
    expect([s.arcade[E(0, ArcadeE.parryUntil)], s.arcade[E(0, ArcadeE.parryLockUntil)]]).toEqual([0, 0]);
    const back: SimEvent[] = [];
    for (let t = 0; t < 120 && s.flags[b] !== 0; t++) back.push(...step(world, [0, 0]));
    expect(of(back, SimEventKind.hitConfirmed)).toMatchObject([{ sourceId: b, target: 1, attacker: 0 }]);
    expect(s.abil[countIdx(0, 0)]).toBe(0);
  });

  it('a parried melee stuns its attacker for 20 game ticks', () => {
    const world = duel('pax', 'curomo');
    const s = world.state;
    s.x[1] = 380;
    const g = now(s) + 2;
    until(world, g);
    step(world, [G, Cmd.primary]); // Ice Shock is cast, and lands on the next tick
    const ev = step(world, [0, 0]);
    expect(of(ev, SimEventKind.parried)).toMatchObject([{ target: 0, attacker: 1, reflected: 0 }]);
    expect(of(ev, SimEventKind.damage)).toEqual([]);
    expect(s.arcade[E(1, ArcadeE.stunUntil)]).toBe(g + 1 + PARRY_STUN_TICKS);
    expect(s.arcade[E(0, ArcadeE.stunUntil)]).toBe(0);
  });

  it('supers are unblockable: neither guard nor a parry window stops them', () => {
    const world = duel('pax', 'sindarosa');
    const s = world.state;
    s.dir[1] = 4;
    s.arcade[T(1, ArcadeT.meter)] = METER_BAR;
    const ev: SimEvent[] = [...step(world, [G, Cmd.super])];
    for (let t = 0; t < 60; t++) ev.push(...step(world, [G, 0]));
    expect(of(ev, SimEventKind.hitConfirmed).length).toBeGreaterThan(0);
    expect(of(ev, SimEventKind.guarded)).toEqual([]);
    expect(of(ev, SimEventKind.parried)).toEqual([]);
  });

  it('a press while stunned opens the window on the first free tick, within the buffer only', () => {
    for (const k of edges(BUFFER_TICKS)) {
      const world = duel();
      const s = world.state;
      const g = now(s);
      s.arcade[E(0, ArcadeE.stunUntil)] = g + k;
      step(world, [G, 0]);
      until(world, g + k + 1);
      expect([k, s.arcade[E(0, ArcadeE.parryUntil)]]).toEqual([k, k <= BUFFER_TICKS ? g + k + PARRY_TICKS + 1 : 0]);
    }
  });
});

describe('whiff lock (rule: a parry window without a hit locks new parries for 20 ticks)', () => {
  it('a press 28 game ticks after a whiffed press is dropped; one at 29 parries (lock edges)', () => {
    const lockEnd = PARRY_TICKS + 1 + PARRY_LOCK_TICKS;
    for (const k of edges(lockEnd)) {
      const world = duel();
      const s = world.state;
      const p = now(s) + 2;
      until(world, p);
      step(world, [G, 0]);
      until(world, p + k);
      step(world, [G, 0]);
      const ev = landAt(world, p + k + 2);
      expect([k, of(ev, SimEventKind.parried).length]).toEqual([k, k >= lockEnd ? 1 : 0]);
    }
  });

  it('mashing inside the window does not extend it', () => {
    const world = duel();
    const p = now(world.state) + 2;
    until(world, p);
    step(world, [G, 0]);
    until(world, p + 5);
    step(world, [G, 0]);
    expect(of(landAt(world, p + PARRY_TICKS + 2), SimEventKind.parried)).toEqual([]);
  });

  it('a successful parry clears the lock: the next press parries again', () => {
    const world = duel();
    const p = now(world.state) + 2;
    until(world, p);
    step(world, [G, 0]);
    expect(of(landAt(world, p + 2), SimEventKind.parried)).toHaveLength(1);
    const q = now(world.state) + 1;
    until(world, q);
    step(world, [G, 0]);
    expect(of(landAt(world, q + 3), SimEventKind.parried)).toHaveLength(1);
  });
});

describe('dash out of guard', () => {
  it('a dash press while guarding starts the dash; block-stun holds it until it ends', () => {
    const world = duel();
    expect(of(step(world, [G | Cmd.dash | Cmd.right, 0]), SimEventKind.dashed)).toHaveLength(1);
    const other = duel();
    const g = now(other.state) + LATE;
    landAt(other, g, G);
    const ticks: number[] = [];
    for (let t = 0; t < 30; t++) {
      const at = now(other.state);
      if (of(step(other, [t === 0 ? G | Cmd.dash : G, 0]), SimEventKind.dashed).length > 0) ticks.push(at);
    }
    expect(ticks).toEqual([g + BLOCK_STUN_TICKS]);
  });
});

describe('Classic', () => {
  it('ignores the guard bit', () => {
    const a = duel('pax', 'sindarosa', false);
    const b = duel('pax', 'sindarosa', false);
    for (const c of [G, G | Cmd.right, Cmd.right, G | Cmd.primary, 0, G]) {
      const kinds = step(a, [c, c | Cmd.primary]).map((e) => e.kind);
      step(b, [c & ~G, (c | Cmd.primary) & ~G]);
      expect(hash(a.state)).toBe(hash(b.state));
      expect(kinds.some((k) => k >= 40)).toBe(false);
    }
  });
});

describe('guard properties', () => {
  const race = fc.constantFrom(...LEGACY_CHARACTERS.filter((c) => c.id !== 'eternal-void').map((c) => c.id));
  /** Guard taps and holds are frequent, so guards, breaks, parries and whiffs all happen. */
  const cmd = fc.tuple(fc.integer({ min: 0, max: 0x3f }), fc.boolean()).map(([c, g]) => c | (g ? G : 0));
  const runs = fc
    .array(fc.tuple(fc.integer({ min: 1, max: 24 }), cmd, cmd), { minLength: 1, maxLength: 40 })
    .map((rs) => rs.flatMap(([k, p, q]) => Array.from({ length: k }, (): [number, number] => [p, q])));

  it('guard and parry obey the rules, and re-simulate to identical hashes, also after a snapshot restore', () => {
    let guarded = 0;
    let parried = 0;
    fc.assert(
      fc.property(race, race, runs, fc.nat(), fc.boolean(), (a, rival, raw, cut, turret) => {
        // A turret run: team 1 is a Sindarosa 300 px away that only fires along team 0's row.
        const inputs = turret ? raw.map(([p]): [number, number] => [p, Cmd.primary]) : raw;
        const make = (): SimWorld => {
          const w = duel(a, turret ? 'sindarosa' : rival);
          w.state.hp[0] = 10_000;
          w.state.hp[1] = 10_000;
          if (turret) w.state.x[1] = 600;
          return w;
        };
        const world = make();
        const s = world.state;
        const edge = [-99, -99];
        const prev = [0, 0];
        const hashes: number[] = [];
        for (const [p, q] of inputs) {
          const g = now(s);
          [p, q].forEach((c, team) => {
            if ((c & ~(prev[team] ?? 0) & G) !== 0) edge[team] = g;
            prev[team] = c;
          });
          const evs = step(world, [p, q]);
          hashes.push(hash(s));
          for (const id of [0, 1]) {
            const d = s.arcade[E(id, ArcadeE.guardDrain)] ?? 0;
            expect(d >= 0 && d <= GUARD_MAX).toBe(true);
          }
          for (const e of evs) {
            const target = e['target'] ?? -1;
            const team = s.team[target] ?? 0;
            if (e.kind === SimEventKind.guarded) {
              guarded++;
              const dmg = evs.find((d) => d.kind === SimEventKind.damage && d.sourceId === e.sourceId && d['target'] === target);
              expect(dmg?.['amount']).toBe(e['chip']);
            } else if (e.kind === SimEventKind.parried) {
              parried++;
              // A guard press (possibly buffered) opened the window: at most BUFFER_TICKS + PARRY_TICKS ago.
              expect(g - (edge[team] ?? -99)).toBeLessThanOrEqual(BUFFER_TICKS + PARRY_TICKS);
              expect(evs.some((d) => d.kind === SimEventKind.damage && d.sourceId === e.sourceId)).toBe(false);
            }
          }
        }
        const again = make();
        const k = cut % inputs.length;
        for (const [p, q] of inputs.slice(0, k)) step(again, [p, q]);
        const buf = createSnapshotBuf(again.state);
        snapshot(again.state, buf);
        for (const [p, q] of inputs.slice(k)) step(again, [p, q]);
        restore(again.state, buf);
        const rest = inputs.slice(k).map(([p, q]) => {
          step(again, [p, q]);
          return hash(again.state);
        });
        expect(rest).toEqual(hashes.slice(k));
      }),
      { numRuns: 100, seed: 0x6a4d },
    );
    expect(guarded).toBeGreaterThan(15);
    expect(parried).toBeGreaterThan(4);
  });
});

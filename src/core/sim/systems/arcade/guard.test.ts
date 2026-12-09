import { describe, expect, it } from 'vitest';
import {
  BLOCK_STUN_TICKS, GUARD_BREAK_STUN_TICKS, GUARD_CHIP_PM, GUARD_DRAIN_PM, GUARD_MAX, GUARD_REGEN,
  HIT_STOP_TICKS, HitStopCause, HitStrength, KNOCKBACK_Q4, METER_PARRY, PARRY_HIT_STOP_TICKS,
  PARRY_LOCK_TICKS, PARRY_STUN_TICKS, PARRY_TICKS,
} from '../../../data/arcade';
import { now } from '../../clock';
import { Cmd, inputMaskFor } from '../../commands';
import { SimEventKind } from '../../events';
import { ArcadeE, ArcadeT, EntityFlag, EntityKind, MAX_ENTITIES } from '../../state';
import { step } from '../../step';
import { E, G, LATE, T, duel, edges, landAt, of, until } from './guard-testkit';
import { canAct, isGuarding } from './stun';

describe('guard and parry table (FUN-DESIGN 2.8, 2.12)', () => {
  it('has the design numbers', () => {
    expect([GUARD_CHIP_PM, BLOCK_STUN_TICKS, GUARD_MAX, GUARD_DRAIN_PM, GUARD_REGEN, GUARD_BREAK_STUN_TICKS])
      .toEqual([250, 8, 1000, 8000, 5, 45]);
    expect([PARRY_TICKS, PARRY_HIT_STOP_TICKS, PARRY_STUN_TICKS, PARRY_LOCK_TICKS, METER_PARRY]).toEqual([8, 10, 20, 20, 150]);
  });

  it('Cmd.guard is bit 12, Arcade only', () => {
    expect(Cmd.guard).toBe(1 << 12);
    expect(inputMaskFor({ rulesetArcade: false }) & G).toBe(0);
    expect(inputMaskFor({ rulesetArcade: true }) & G).toBe(G);
  });
});

describe('guard (rule: hold to guard; cannot move or cast)', () => {
  it('a held guard stops movement and casting; releasing it frees the character at once', () => {
    const world = duel('sindarosa', 'pax');
    const s = world.state;
    step(world, [G | Cmd.right | Cmd.primary, 0]);
    expect(s.x[0]).toBe(300);
    expect(canAct(world, 0)).toBe(false);
    expect(isGuarding(s, 0)).toBe(true);
    let bullets = 0;
    for (let id = 0; id < MAX_ENTITIES; id++) if (s.kind[id] === EntityKind.projectile && s.flags[id] !== 0) bullets++;
    expect(bullets).toBe(0);
    step(world, [Cmd.right, 0]);
    expect(s.x[0]).toBeGreaterThan(300);
  });

  it('cannot guard while stunned or in cast recovery', () => {
    const world = duel();
    const s = world.state;
    s.arcade[E(0, ArcadeE.stunUntil)] = now(s) + 5;
    step(world, [G, 0]);
    expect(isGuarding(s, 0)).toBe(false);
    const other = duel();
    other.state.flags[0] = (other.state.flags[0] ?? 0) | EntityFlag.frozen;
    step(other, [G, 0]);
    expect(isGuarding(other.state, 0)).toBe(false);
  });
});

describe('guarded hit (rule: 250 pm chip, no hit-stun, 8 ticks of block-stun, light knockback)', () => {
  it('deals 250 pm of the unguarded damage with `guarded` instead of `hitConfirmed`, no combo, no stun', () => {
    const open = duel();
    const hit = of(landAt(open, now(open.state) + 2), SimEventKind.hitConfirmed)[0];
    expect(hit).toMatchObject({ target: 0, combo: 1, scalePm: 1000, strength: HitStrength.heavy });
    const world = duel();
    const s = world.state;
    const hp = s.hp[0] ?? 0;
    const g = now(s) + LATE;
    const ev = landAt(world, g, G);
    const chip = ((hit?.['amount'] ?? 0) * GUARD_CHIP_PM) / 1000;
    expect(of(ev, SimEventKind.hitConfirmed)).toEqual([]);
    expect(of(ev, SimEventKind.damage)).toMatchObject([{ target: 0, amount: chip }]);
    expect(of(ev, SimEventKind.guarded)).toMatchObject([{ target: 0, attacker: 1, chip }]);
    expect(of(ev, SimEventKind.hitStop)).toMatchObject([{ ticks: HIT_STOP_TICKS[HitStrength.heavy], cause: HitStopCause.hit }]);
    expect(s.hp[0]).toBe(hp - chip);
    expect(s.arcade[E(0, ArcadeE.stunUntil)]).toBe(0);
    expect(s.arcade[T(1, ArcadeT.comboHits)]).toBe(0);
    expect(s.arcade[T(1, ArcadeT.confirmTick)]).toBe(0);
    expect(s.arcade[E(0, ArcadeE.kbVx)]).toBe(-KNOCKBACK_Q4[HitStrength.light]);
    expect(s.arcade[E(0, ArcadeE.blockUntil)]).toBe(g + BLOCK_STUN_TICKS);
  });

  it('block-stun holds the character for 8 game ticks even with guard released (edges 7, 8, 9)', () => {
    const world = duel();
    const s = world.state;
    const g = now(s) + LATE;
    landAt(world, g, G);
    for (const k of edges(BLOCK_STUN_TICKS)) {
      until(world, g + k);
      expect([k, canAct(world, 0), isGuarding(s, 0)]).toEqual([k, k >= BLOCK_STUN_TICKS, k < BLOCK_STUN_TICKS]);
    }
  });

  it('a hit during block-stun is guarded even with guard released', () => {
    const world = duel();
    const g = now(world.state) + LATE;
    landAt(world, g, G);
    const ev = landAt(world, g + BLOCK_STUN_TICKS - 1);
    expect(of(ev, SimEventKind.guarded)).toHaveLength(1);
    expect(of(ev, SimEventKind.hitConfirmed)).toEqual([]);
  });
});

describe('guard meter (rule: drains floor(dealt * 8000 / maxHp), regenerates 5 per game tick, breaks at 0)', () => {
  it('drains by the chip share of max HP and regenerates 5 per game tick only while not guarding', () => {
    const world = duel();
    const s = world.state;
    const g = now(s) + LATE;
    const chip = of(landAt(world, g, G), SimEventKind.guarded)[0]?.['chip'] ?? 0;
    const drain = Math.floor((chip * GUARD_DRAIN_PM) / (s.maxHp[0] ?? 1));
    expect(drain).toBeGreaterThan(0);
    expect(s.arcade[E(0, ArcadeE.guardDrain)]).toBe(drain);
    // Held guard (and block-stun): no regeneration; the frozen hit-stop ticks do not count either.
    until(world, g + 12, G);
    expect(s.arcade[E(0, ArcadeE.guardDrain)]).toBe(drain);
    step(world, [0, 0]);
    step(world, [0, 0]);
    expect(s.arcade[E(0, ArcadeE.guardDrain)]).toBe(Math.max(0, drain - 2 * GUARD_REGEN));
    until(world, now(s) + 400);
    expect(s.arcade[E(0, ArcadeE.guardDrain)]).toBe(0);
  });

  it('an emptied meter breaks the guard: `guardBroken` and 60 ticks of stun instead of block-stun', () => {
    const world = duel();
    const s = world.state;
    s.arcade[E(0, ArcadeE.guardDrain)] = GUARD_MAX - 1;
    const g = now(s) + LATE;
    const ev = landAt(world, g, G);
    expect(ev.map((e) => e.kind).filter((k) => k >= 40)).toEqual([
      SimEventKind.guarded, SimEventKind.hitStop, SimEventKind.guardBroken,
    ]);
    expect(of(ev, SimEventKind.guardBroken)[0]).toMatchObject({ target: 0 });
    expect(s.arcade[E(0, ArcadeE.guardDrain)]).toBe(GUARD_MAX);
    expect(s.arcade[E(0, ArcadeE.blockUntil)]).toBe(0);
    expect(s.arcade[E(0, ArcadeE.stunUntil)]).toBe(g + GUARD_BREAK_STUN_TICKS);
    // Stunned: the held guard does not guard, so the next hit is a confirmed combo hit.
    const next = landAt(world, g + 10, G);
    expect(of(next, SimEventKind.hitConfirmed)).toMatchObject([{ target: 0, combo: 1 }]);
  });

  it('drain one short of empty does not break', () => {
    const world = duel();
    const s = world.state;
    const chip = of(landAt(duel(), now(s) + LATE, G), SimEventKind.guarded)[0]?.['chip'] ?? 0;
    const drain = Math.floor((chip * GUARD_DRAIN_PM) / (s.maxHp[0] ?? 1));
    s.arcade[E(0, ArcadeE.guardDrain)] = GUARD_MAX - drain - 1;
    expect(of(landAt(world, now(s) + LATE, G), SimEventKind.guardBroken)).toEqual([]);
    expect(s.arcade[E(0, ArcadeE.guardDrain)]).toBe(GUARD_MAX - 1);
  });
});

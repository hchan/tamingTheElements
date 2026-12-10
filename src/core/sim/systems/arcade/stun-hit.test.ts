import { describe, expect, it } from 'vitest';
import {
  COMBO_STUN_CAP_TICKS, FREEZE_STUN_TICKS, HIT_STUN_TICKS, JUGGLE_LIMIT, JUGGLE_STUN_STEP, KNOCKBACK_DECAY_Q4,
  KNOCKBACK_Q4, MIN_HIT_STUN_TICKS, RECOVERY_INVULN_TICKS, RecoveredReason, STUN_IMMUNE_TICKS,
} from '../../../data/arcade';
import { isFrozen, now } from '../../clock';
import { Cmd } from '../../commands';
import { EventSink, SimEventKind } from '../../events';
import { ArcadeE, EntityFlag, STATUS_SLOTS, STATUS_STRIDE, cooldownIdx } from '../../state';
import { step } from '../../step';
import { ABILITY_DEFS } from '../projectile';
import { HIT_STUN } from './hit';
import { SHORT_HIT_STUN_ENABLED, SHORT_HIT_STUN_PM, SHORT_SUPER_STUN_ENABLED, SHORT_SUPER_STUN_PM, LONG_RECOVERY_INVULN_ENABLED, LONG_RECOVERY_INVULN_TICKS, SNAG_ROOT_COUNTS_IN_STUN_BUDGET, SHORT_SNAG_ROOT_ENABLED, SHORT_SNAG_ROOT_PM, SNAG_ROOT_TICKS, SNAG_ROOT_BREAKS_ON_HIT_ENABLED } from '../../../data/arcade-traps';
import { SIZE_ONE } from '../../../data/size';
import { breakRootOnHit, snagRootTicks } from './snag';
import { applyStun, canAct, hitStunTicks, superStunTicks, isInvulnerable, isStunned, recoveryInvulnTicks, rootStunSeed } from './stun';
import { E, GAME_TICK, duel, firstHit, slug, stunOf } from './stun-testkit';

describe('stun and knockback tables (FUN-DESIGN 2.3)', () => {
  it('has the design numbers', () => {
    expect(HIT_STUN_TICKS).toEqual([12, 16, 20, 26]);
    expect([JUGGLE_STUN_STEP, MIN_HIT_STUN_TICKS, JUGGLE_LIMIT]).toEqual([4, 6, 3]);
    expect([COMBO_STUN_CAP_TICKS, RECOVERY_INVULN_TICKS, FREEZE_STUN_TICKS]).toEqual([60, 20, 45]);
    expect(STUN_IMMUNE_TICKS).toBe(30);
    expect(KNOCKBACK_Q4).toEqual([96, 144, 224, 256]);
    expect(KNOCKBACK_DECAY_Q4).toBe(16);
    expect([RecoveredReason.stunEnded, RecoveredReason.juggleCap, RecoveredReason.stunCap]).toEqual([0, 1, 2]);
  });

  it('per ability: stun by strength, Tornado 45 and Entangling Vines (the Snag hit) 12', () => {
    expect(HIT_STUN).toHaveLength(ABILITY_DEFS.length);
    const want: Record<string, number> = {
      'wind-cone': 12, fireball: 16, 'fire-blast': 20, 'ground-shock': 20, hurricane: 12, tornado: 45,
      'entangling-vines': 12,
    };
    for (const [id, n] of Object.entries(want)) expect([id, stunOf(id)]).toEqual([id, n]);
  });
});

describe('hit-stun', () => {
  const cases = [
    ['cyclonius', Cmd.secondary, 'wind-cone', 12],
    ['fiara', Cmd.secondary, 'fireball', 16],
    ['sindarosa', Cmd.primary, 'fire-blast', 20],
    ['pax', Cmd.secondary, 'ground-shock', 20],
    ['cyclonius', Cmd.primary, 'tornado', 45],
  ] as const;
  for (const [race, cmd, id, n] of cases) {
    it(`${id} stuns ${String(n)} game ticks from the hit`, () => {
      const world = duel(race, 'pax');
      const [game, evs] = firstHit(world, cmd);
      expect(slug(evs.find((e) => e.kind === SimEventKind.hitConfirmed)?.['ability'] ?? -1)).toBe(id);
      const s = world.state;
      expect(s.arcade[E(1, ArcadeE.stunUntil)]).toBe(game + n);
      expect([s.arcade[E(1, ArcadeE.comboStunTotal)], s.arcade[E(1, ArcadeE.juggle)]]).toEqual([n, 0]);
      // Arcade freezes are stuns: no Classic frozen flag, no Tornado status slot.
      expect((s.flags[1] ?? 0) & EntityFlag.frozen).toBe(0);
      expect(s.status.subarray(STATUS_SLOTS * STATUS_STRIDE, 2 * STATUS_SLOTS * STATUS_STRIDE).every((v) => v === 0)).toBe(
        true,
      );
    });
  }

  it('a stunned character cannot move or cast; it can again on the tick the stun ends', () => {
    const world = duel('sindarosa', 'sindarosa');
    const s = world.state;
    const [game] = firstHit(world, Cmd.primary);
    const until = s.arcade[E(1, ArcadeE.stunUntil)] ?? 0;
    expect(until).toBe(game + 20);
    const cd = cooldownIdx(1, 0);
    const ready = s.abil[cd];
    while (now(s) < until) {
      expect([isStunned(s, 1), canAct(world, 1)]).toEqual([true, false]);
      const x = s.x[1] ?? 0;
      // Only the knockback moves it (none while the hit-stop holds the clock), and no cast books a cooldown.
      const kb = isFrozen(s) ? 0 : (s.arcade[E(1, ArcadeE.kbVx)] ?? 0) / 16;
      const evs = step(world, [0, Cmd.left | Cmd.primary]);
      expect(evs.some((e) => e.sourceId === 1)).toBe(false);
      expect([s.x[1], s.abil[cd]]).toEqual([x + kb, ready]);
    }
    expect(s.x[1]).toBe(580 + 105);
    expect([isStunned(s, 1), canAct(world, 1)]).toEqual([false, true]);
    step(world, [0, Cmd.left | Cmd.primary]);
    expect(s.abil[cd]).not.toBe(ready);
  });

  it('juggle: each hit while stunned takes JUGGLE_STUN_STEP (4) off, never under 6; at juggle 3 the next hit recovers (reason 1)', () => {
    const world = duel('sindarosa', 'pax');
    const s = world.state;
    const sink = new EventSink(0);
    const stuns: number[] = [];
    let g = 0;
    // Each hit lands one tick before the stun would end, so every stun extends the chain.
    for (let k = 0; k < 4; k++) {
      s.arcade[GAME_TICK] = g;
      applyStun(world, sink, 0, 1, 20);
      const until = s.arcade[E(1, ArcadeE.stunUntil)] ?? 0;
      stuns.push(until - g);
      expect(s.arcade[E(1, ArcadeE.juggle)]).toBe(k);
      g = until - 1;
    }
    expect(stuns).toEqual([20, 16, 12, 8]);
    expect([g, sink.events]).toEqual([52, []]);
    s.arcade[GAME_TICK] = g;
    applyStun(world, sink, 0, 1, 20);
    expect(sink.events.map((e) => [e.kind, e['id'], e['reason']])).toEqual([[SimEventKind.recovered, 1, 1]]);
    expect([isStunned(s, 1), isInvulnerable(s, 1), s.arcade[E(1, ArcadeE.invulnUntil)]]).toEqual([false, true, 72]);
    expect([s.arcade[E(1, ArcadeE.juggle)], s.arcade[E(1, ArcadeE.comboStunTotal)]]).toEqual([0, 0]);
    s.arcade[GAME_TICK] = 72;
    expect(isInvulnerable(s, 1)).toBe(false);
  });

  it('stun cap: the hit that would push the chain past COMBO_STUN_CAP_TICKS (60) ends the stun instead (reason 2)', () => {
    const world = duel('sindarosa', 'pax');
    const s = world.state;
    const sink = new EventSink(0);
    const hit = (g: number): void => {
      s.arcade[GAME_TICK] = g;
      applyStun(world, sink, 0, 1, 60);
    };
    hit(0); // base 60 on a 60 cap: 60
    expect([s.arcade[E(1, ArcadeE.stunUntil)], s.arcade[E(1, ArcadeE.comboStunTotal)]]).toEqual([60, 60]);
    hit(30); // juggle 1: 30 + 56 = 86 adds 26: total 86 > 60
    expect(sink.events.map((e) => [e['id'], e['reason']])).toEqual([[1, RecoveredReason.stunCap]]);
    expect([s.arcade[E(1, ArcadeE.stunUntil)], s.arcade[E(1, ArcadeE.invulnUntil)], isStunned(s, 1)]).toEqual([
      30, 50, false,
    ]);
  });

  it.each([
    ['fireball', 16, 26, 16],
    ['wind cone', 12, 20, 12],
    ['icicles', 12, 15, 12],
    ['fire blast', 20, 30, 20],
  ])('%s chain (base %i, re-hit every %i ticks) is stunned until game tick %i', (_n, base, cd, end) => {
    const world = duel('sindarosa', 'pax');
    const s = world.state;
    const sink = new EventSink(0);
    s.arcade[GAME_TICK] = 0;
    applyStun(world, sink, 0, 1, base);
    for (let g = cd; (s.arcade[E(1, ArcadeE.stunUntil)] ?? 0) > g; g += cd) {
      s.arcade[GAME_TICK] = g;
      applyStun(world, sink, 0, 1, base);
    }
    expect(sink.events).toEqual([]);
    expect([s.arcade[E(1, ArcadeE.stunUntil)], s.arcade[E(1, ArcadeE.comboStunTotal)]]).toEqual([end, end]);
  });

  it('a shorter stun never cuts a longer one, and a hit on a free victim starts a new combo', () => {
    const world = duel('sindarosa', 'pax');
    const s = world.state;
    const sink = new EventSink(0);
    applyStun(world, sink, 0, 1, 60);
    applyStun(world, sink, 0, 1, 12);
    expect([s.arcade[E(1, ArcadeE.stunUntil)], s.arcade[E(1, ArcadeE.juggle)]]).toEqual([60, 1]);
    s.arcade[GAME_TICK] = 60;
    s.arcade[E(1, ArcadeE.wallBounced)] = 1;
    applyStun(world, sink, 0, 1, 12);
    expect([
      s.arcade[E(1, ArcadeE.stunUntil)], s.arcade[E(1, ArcadeE.juggle)], s.arcade[E(1, ArcadeE.comboStunTotal)],
      s.arcade[E(1, ArcadeE.wallBounced)],
    ]).toEqual([72, 0, 12, 0]);
  });

  it('an invulnerable character lets projectiles through and is not touched by melee', () => {
    for (const [race, cmd] of [['sindarosa', Cmd.primary], ['pax', Cmd.secondary]] as const) {
      const world = duel(race, 'pax');
      world.state.arcade[E(1, ArcadeE.invulnUntil)] = 1000;
      for (let t = 0; t < 120; t++) {
        world.state.x[1] = 580;
        expect(step(world, [cmd, 0]).some((e) => e.kind === SimEventKind.damage)).toBe(false);
      }
      expect(world.state.hp[1]).toBe(10_000);
    }
  });

  it('Entangling Vines is Snag in Arcade (FUN-DESIGN 2.20): it roots 60 once per cast and its hit stuns SNAG_STUN_TICKS (12), no Classic freeze or effect entity', () => {
    const world = duel('treenoc', 'pax');
    const s = world.state;
    let game = -1;
    for (let t = 0; t < 30 && game < 0; t++) {
      const g = now(s);
      step(world, [Cmd.primary, 0]);
      if ((s.arcade[E(1, ArcadeE.rootUntil)] ?? 0) !== 0) game = g;
    }
    expect(s.arcade[E(1, ArcadeE.rootUntil)]).toBe(game + 60);
    expect(s.arcade[E(1, ArcadeE.stunUntil)]).toBe(game + 12);
    expect(s.hp[1]).toBeLessThan(10_000); // the rope hurts (SNAG_DAMAGE)
    expect((s.flags[1] ?? 0) & EntityFlag.frozen).toBe(0);
    for (let t = 0; t < 10; t++) step(world, [0, 0]);
    expect(s.arcade[E(1, ArcadeE.rootUntil)]).toBe(game + 60); // one root per cast, not renewed by the hit box
  });
});

describe('Snag root counts into the stun budget (parked lever, off)', () => {
  it('is off in the shipped data (NO-GO: streak target missed)', () => {
    expect(SNAG_ROOT_COUNTS_IN_STUN_BUDGET).toBe(false);
  });

  it('when enabled the root ticks left seed the budget, capped, never the fresh full root', () => {
    expect(rootStunSeed(20, 60, true)).toBe(20);
    expect(rootStunSeed(60, 60, true)).toBe(0);
    expect(rootStunSeed(0, 60, true)).toBe(0);
    expect(rootStunSeed(70, 90, true)).toBe(COMBO_STUN_CAP_TICKS);
    expect(rootStunSeed(20, 60, false)).toBe(0);
  });
});

describe('Long post-cap invulnerability (parked lever 5, off)', () => {
  it('is off in the shipped data and off returns RECOVERY_INVULN_TICKS', () => {
    expect(LONG_RECOVERY_INVULN_ENABLED).toBe(false);
    expect(recoveryInvulnTicks()).toBe(RECOVERY_INVULN_TICKS);
    expect(recoveryInvulnTicks(false)).toBe(RECOVERY_INVULN_TICKS);
  });
  it('when enabled the longer value applies', () => {
    expect(recoveryInvulnTicks(true)).toBe(LONG_RECOVERY_INVULN_TICKS);
    expect(LONG_RECOVERY_INVULN_TICKS).toBeGreaterThan(RECOVERY_INVULN_TICKS);
  });
});

describe('Shorter per-hit stun (parked lever 3, off)', () => {
  it('is off in the shipped data and off leaves the juggle formula unchanged', () => {
    expect(SHORT_HIT_STUN_ENABLED).toBe(false);
    expect(hitStunTicks(20, 0)).toBe(20);
    expect(hitStunTicks(20, 2)).toBe(12);
    expect(hitStunTicks(20, 9)).toBe(MIN_HIT_STUN_TICKS);
    expect(hitStunTicks(20, 2, false)).toBe(12);
  });
  it('when enabled the stun is scaled and floored at MIN_HIT_STUN_TICKS', () => {
    expect(hitStunTicks(20, 0, true)).toBe(Math.floor((20 * SHORT_HIT_STUN_PM) / 1000));
    expect(hitStunTicks(20, 9, true)).toBe(MIN_HIT_STUN_TICKS);
    expect(SHORT_HIT_STUN_PM).toBeLessThan(1000);
  });
});

describe('Shorter Snag root (parked lever 4, off)', () => {
  it('is off in the shipped data and off keeps the full root', () => {
    expect(SHORT_SNAG_ROOT_ENABLED).toBe(false);
    expect(snagRootTicks(SIZE_ONE)).toBe(SNAG_ROOT_TICKS);
    expect(snagRootTicks(SIZE_ONE, false)).toBe(SNAG_ROOT_TICKS);
  });
  it('when enabled the root is scaled down', () => {
    expect(snagRootTicks(SIZE_ONE, true)).toBe(Math.floor((SNAG_ROOT_TICKS * SHORT_SNAG_ROOT_PM) / 1000));
    expect(SHORT_SNAG_ROOT_PM).toBeLessThan(1000);
  });
});

describe('Snag root breaks on first hit (parked lever 6, off)', () => {
  const rooted = () => {
    const s = duel('fiara', 'treenoc').state;
    s.arcade[E(1, ArcadeE.rootUntil)] = now(s) + 1000;
    return s;
  };
  const sink = new EventSink(0);
  it('is off in the shipped data and off leaves the root', () => {
    expect(SNAG_ROOT_BREAKS_ON_HIT_ENABLED).toBe(false);
    const s = rooted();
    breakRootOnHit(s, sink, 0, 1);
    expect(s.arcade[E(1, ArcadeE.rootUntil)]).toBe(now(s) + 1000);
  });
  it('when enabled the root ends', () => {
    const s = rooted();
    breakRootOnHit(s, sink, 0, 1, true);
    expect(s.arcade[E(1, ArcadeE.rootUntil)]).toBe(0);
  });
});

describe('Shorter super stun (parked lever 7, off)', () => {
  it('is off in the shipped data and off keeps the super stun', () => {
    expect(SHORT_SUPER_STUN_ENABLED).toBe(false);
    expect(superStunTicks(40, true)).toBe(40);
    expect(superStunTicks(40, true, false)).toBe(40);
  });
  it('when enabled only a super is scaled, floored at MIN_HIT_STUN_TICKS', () => {
    expect(superStunTicks(40, true, true)).toBe(Math.floor((40 * SHORT_SUPER_STUN_PM) / 1000));
    expect(superStunTicks(1, true, true)).toBe(MIN_HIT_STUN_TICKS);
    expect(superStunTicks(40, false, true)).toBe(40);
    expect(SHORT_SUPER_STUN_PM).toBeLessThan(1000);
  });
});

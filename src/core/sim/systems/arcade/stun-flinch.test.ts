import { describe, expect, it } from 'vitest';
import {
  COMBO_STUN_CAP_TICKS, HIT_STUN_TICKS, RecoveredReason, STUN_IMMUNE_TICKS, SUPER_COMBO_STUN_CAP_TICKS,
} from '../../../data/arcade';
import { EventSink, SimEventKind } from '../../events';
import { hash } from '../../hash';
import { createSnapshotBuf, restore, snapshot } from '../../snapshot';
import { ArcadeE } from '../../state';
import type { SimWorld } from '../../world';
import { applyStun, expireStuns, isStunned, stunImmune } from './stun';
import { E, GAME_TICK, duel } from './stun-testkit';

describe('stun is a flinch, not a lock (SIM_VERSION 117)', () => {
  // Mirrors the hit path: a plain hit stuns only when the victim is not inside the re-stun window (hit.ts).
  const chain = (hits: readonly (readonly [number, number])[], ticks: number): [number, number] => {
    const world = duel('sindarosa', 'pax');
    const s = world.state;
    const sink = new EventSink(0);
    let stunned = 0;
    let run = 0;
    let longest = 0;
    for (let g = 0; g < ticks; g++) {
      s.arcade[GAME_TICK] = g;
      for (const [every, base] of hits) {
        if (g % every === 0 && !stunImmune(s, 1)) applyStun(world, sink, 0, 1, base);
      }
      if (isStunned(s, 1)) {
        stunned++;
        run++;
        longest = Math.max(longest, run);
      } else run = 0;
    }
    return [stunned / ticks, longest];
  };

  it('a light hit every 20 ticks stuns at most 35% of 1000 ticks and never more than 26 in a row', () => {
    const [share, longest] = chain([[20, HIT_STUN_TICKS[0]]], 1000);
    expect(share).toBeLessThanOrEqual(0.35);
    expect(longest).toBeLessThanOrEqual(26);
  });

  it('a double team of light, medium and heavy hitters never chains past COMBO_STUN_CAP_TICKS', () => {
    const [, longest] = chain([[20, HIT_STUN_TICKS[0]], [30, HIT_STUN_TICKS[1]], [26, HIT_STUN_TICKS[2]]], 2000);
    expect(longest).toBeLessThanOrEqual(COMBO_STUN_CAP_TICKS);
  });

  /** Five super hits, each landing while the victim is still stunned (GAME_TICK advances between hits so the chain builds). */
  const superChainEnding = (lastBase: number): { sink: EventSink; total: number; until: number } => {
    const world = duel('sindarosa', 'pax');
    const s = world.state;
    const sink = new EventSink(0);
    // [game tick, base]: totals 26, 42, 58 (stuns 26, 22, 18 after the juggle step), then the last hit adds `lastBase - 14`; room left is cap - 58.
    for (const [tick, base] of [[0, 26], [20, 26], [40, 26], [56, lastBase]] as const) {
      s.arcade[GAME_TICK] = tick;
      applyStun(world, sink, 0, 1, base, true);
    }
    return { sink, total: s.arcade[E(1, ArcadeE.comboStunTotal)] ?? 0, until: s.arcade[E(1, ArcadeE.stunUntil)] ?? 0 };
  };

  it('a super chain that ends at exactly SUPER_COMBO_STUN_CAP_TICKS (66) is allowed', () => {
    const { sink, total, until } = superChainEnding(22);
    expect(sink.events).toEqual([]);
    expect(total).toBe(SUPER_COMBO_STUN_CAP_TICKS);
    expect(until).toBe(SUPER_COMBO_STUN_CAP_TICKS);
  });

  it('a super chain that would end at 67 is clamped to 66 (no recovery), and one more super at 66 recovers (stunCap)', () => {
    const { sink, total, until } = superChainEnding(23);
    expect(sink.events).toEqual([]);
    expect(total).toBe(SUPER_COMBO_STUN_CAP_TICKS);
    expect(until).toBe(SUPER_COMBO_STUN_CAP_TICKS);
    const world = duel('sindarosa', 'pax');
    const s = world.state;
    const sink2 = new EventSink(0);
    s.arcade[E(1, ArcadeE.comboStunTotal)] = SUPER_COMBO_STUN_CAP_TICKS;
    s.arcade[E(1, ArcadeE.stunUntil)] = SUPER_COMBO_STUN_CAP_TICKS;
    s.arcade[GAME_TICK] = SUPER_COMBO_STUN_CAP_TICKS - 10;
    applyStun(world, sink2, 0, 1, 26, true);
    expect(sink2.events.map((e) => [e.kind, e['reason']])).toEqual([[SimEventKind.recovered, RecoveredReason.stunCap]]);
    expect(s.arcade[E(1, ArcadeE.stunUntil)]).toBe(SUPER_COMBO_STUN_CAP_TICKS - 10);
  });

  it('a super root right after the same super hit recovered the victim does not restart a stun (SIM_VERSION 119)', () => {
    const world = duel('sindarosa', 'pax');
    const s = world.state;
    const sink = new EventSink(0);
    s.arcade[E(1, ArcadeE.comboStunTotal)] = SUPER_COMBO_STUN_CAP_TICKS;
    s.arcade[E(1, ArcadeE.stunUntil)] = SUPER_COMBO_STUN_CAP_TICKS;
    s.arcade[GAME_TICK] = SUPER_COMBO_STUN_CAP_TICKS - 10;
    applyStun(world, sink, 0, 1, 26, true); // room 0: recovers
    applyStun(world, sink, 0, 1, 40, true); // the root of the same super, same tick
    expect(sink.events.map((e) => e['reason'])).toEqual([RecoveredReason.stunCap]);
    expect(isStunned(s, 1)).toBe(false);
    expect(s.arcade[E(1, ArcadeE.comboStunTotal)]).toBe(0);
  });

  it('a normal combo near COMBO_STUN_CAP_TICKS counts toward the super cap: a super hit past the cap is clamped to it (SIM_VERSION 119)', () => {
    const world = duel('sindarosa', 'pax');
    const s = world.state;
    const sink = new EventSink(0);
    applyStun(world, sink, 0, 1, 58); // a plain chain of 58, under the plain cap of 60
    expect(s.arcade[E(1, ArcadeE.comboStunTotal)]).toBe(58);
    expect(sink.events).toEqual([]);
    s.arcade[GAME_TICK] = 50;
    applyStun(world, sink, 0, 1, 26, true); // juggle 1: 22 ticks, until 72, adds 14 -> room is 8 -> clamped
    expect(sink.events).toEqual([]);
    expect(s.arcade[E(1, ArcadeE.comboStunTotal)]).toBe(SUPER_COMBO_STUN_CAP_TICKS);
    expect(s.arcade[E(1, ArcadeE.stunUntil)]).toBe(SUPER_COMBO_STUN_CAP_TICKS);
    expect(s.arcade[E(1, ArcadeE.invulnUntil)] ?? 0).toBe(0);
  });

  it('a super on the tick a stun expires carries the old budget (SIM_VERSION 119 expiry seam)', () => {
    const world = duel('sindarosa', 'pax');
    const s = world.state;
    const sink = new EventSink(0);
    applyStun(world, sink, 0, 1, 60, true);
    expect(s.arcade[E(1, ArcadeE.comboStunTotal)]).toBe(60);
    s.arcade[GAME_TICK] = 60; // the stun ends this tick
    expireStuns(world, sink);
    expect(s.arcade[E(1, ArcadeE.comboStunTotal)]).toBe(-60); // expired, budget remembered
    applyStun(world, sink, 0, 1, 26, true);
    // carried 60 + a fresh super hit, never past the super cap (clamped)
    expect(s.arcade[E(1, ArcadeE.comboStunTotal)]).toBeGreaterThan(60);
    expect(s.arcade[E(1, ArcadeE.comboStunTotal)]).toBeLessThanOrEqual(SUPER_COMBO_STUN_CAP_TICKS);
  });

  it('snapshot on the expiry tick with a negative comboStunTotal restores to the same carry (SIM_VERSION 119)', () => {
    const expireThenSuper = (world: SimWorld, mid?: (w: SimWorld) => void): [number, number] => {
      const sink = new EventSink(0);
      applyStun(world, sink, 0, 1, 60, true);
      world.state.arcade[GAME_TICK] = 60;
      expireStuns(world, sink);
      expect(world.state.arcade[E(1, ArcadeE.comboStunTotal)]).toBe(-60);
      mid?.(world);
      applyStun(world, sink, 0, 1, 26, true);
      return [hash(world.state), world.state.arcade[E(1, ArcadeE.comboStunTotal)] ?? 0];
    };
    const plain = expireThenSuper(duel('sindarosa', 'pax'));
    const restored = expireThenSuper(duel('sindarosa', 'pax'), (w) => {
      const buf = createSnapshotBuf(w.state);
      snapshot(w.state, buf);
      w.state.arcade[E(1, ArcadeE.comboStunTotal)] = 0; // clobber, then restore
      restore(w.state, buf);
    });
    expect(restored).toEqual(plain);
  });

  it('a super 30 ticks or more after expiry starts a fresh chain, and recovered(stunEnded) is emitted once', () => {
    const world = duel('sindarosa', 'pax');
    const s = world.state;
    const sink = new EventSink(0);
    applyStun(world, sink, 0, 1, 60, true);
    s.arcade[GAME_TICK] = 60;
    expireStuns(world, sink);
    s.arcade[GAME_TICK] = 61;
    expireStuns(world, sink);
    expect(sink.events.filter((e) => e['reason'] === RecoveredReason.stunEnded)).toHaveLength(1);
    s.arcade[GAME_TICK] = 60 + STUN_IMMUNE_TICKS;
    applyStun(world, sink, 0, 1, 26, true);
    expect(s.arcade[E(1, ArcadeE.comboStunTotal)]).toBe(26);
  });

  it('a super hit leaving the chain between the plain cap and the super cap still extends the stun', () => {
    const world = duel('sindarosa', 'pax');
    const s = world.state;
    const sink = new EventSink(0);
    applyStun(world, sink, 0, 1, 76, true);
    const total = s.arcade[E(1, ArcadeE.comboStunTotal)] ?? 0;
    expect(total).toBeGreaterThan(COMBO_STUN_CAP_TICKS);
    expect(total).toBeLessThanOrEqual(SUPER_COMBO_STUN_CAP_TICKS);
    expect(sink.events).toEqual([]);
    expect(s.arcade[E(1, ArcadeE.stunUntil)]).toBe(total);
  });

  it('a super hit after a prefix still applies its stun (the sup bypass)', () => {
    const world = duel('sindarosa', 'pax');
    const s = world.state;
    const sink = new EventSink(0);
    for (let i = 0; i < 4; i++) applyStun(world, sink, 0, 1, 20); // juggle 3: a plain hit now recovers
    applyStun(world, sink, 0, 1, 46, true);
    expect(sink.events).toEqual([]);
    expect(isStunned(s, 1)).toBe(true);
    expect(s.arcade[E(1, ArcadeE.stunUntil)]).toBeGreaterThanOrEqual(30);
    applyStun(world, sink, 0, 1, 20);
    expect(isStunned(s, 1)).toBe(false);
  });
});

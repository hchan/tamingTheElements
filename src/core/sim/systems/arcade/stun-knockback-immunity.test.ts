import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { HitStrength, KNOCKBACK_Q4, STUN_IMMUNE_TICKS } from '../../../data/arcade';
import { Cmd } from '../../commands';
import { EventSink } from '../../events';
import { ArcadeE } from '../../state';
import { step } from '../../step';
import { setKnockback } from './knockback';
import { applyStun, isStunned, stunImmune } from './stun';
import { E, EAST, GAME_TICK, NORTH, WEST, duel, firstHit, slide } from './stun-testkit';

describe('knockback', () => {
  it('travels 21, 45, 105 and 136 px for light, medium, heavy and super, and moves a stunned victim', () => {
    const got = KNOCKBACK_Q4.map((q) => {
      const world = duel('sindarosa', 'pax');
      world.state.x[0] = 50; // behind the victim: a slide through the attacker would be pushed apart (SIM_VERSION 126)
      world.state.x[1] = 400;
      setKnockback(world.state, 1, q, EAST);
      return slide(world)[0];
    });
    expect(got).toEqual([21, 45, 105, 136]);
    const world = duel('sindarosa', 'pax');
    world.state.x[0] = 1000; // well clear of the south-west slide (no push-apart)
    world.state.arcade[E(1, ArcadeE.stunUntil)] = 1000;
    setKnockback(world.state, 1, KNOCKBACK_Q4[HitStrength.light], 5); // dir8 5: south-west
    expect(slide(world)).toEqual([-21, 21]);
  });

  it('a projectile pushes along its dir8; melee along the caster-to-victim centre delta', () => {
    const proj = duel('sindarosa', 'pax');
    firstHit(proj, Cmd.primary);
    expect([proj.state.arcade[E(1, ArcadeE.kbVx)], proj.state.arcade[E(1, ArcadeE.kbVy)]]).toEqual([224, 0]);
    // Ground Shock is centred on Pax; the victim sits up and to the left of it.
    const melee = duel('pax', 'treenoc');
    melee.state.x[1] = 440;
    melee.state.y[1] = 240;
    firstHit(melee, Cmd.secondary);
    expect([melee.state.arcade[E(1, ArcadeE.kbVx)], melee.state.arcade[E(1, ArcadeE.kbVy)]]).toEqual([-224, -224]);
  });

  it('bounces off the first wall of a combo at half speed, then stops at the next one; a new combo resets it', () => {
    const world = duel('sindarosa', 'pax');
    const s = world.state;
    const maxX = world.arena.x + world.arena.w - (s.w[1] ?? 0);
    s.x[1] = maxX - 30;
    setKnockback(s, 1, KNOCKBACK_Q4[HitStrength.heavy], EAST);
    slide(world);
    // 14 + 13 then the wall (192 Q4 left), back at -96 decayed: 5 + 4 + 3 + 2 + 1 px.
    expect([s.x[1], s.arcade[E(1, ArcadeE.wallBounced)]]).toEqual([maxX - 15, 1]);
    setKnockback(s, 1, KNOCKBACK_Q4[HitStrength.heavy], EAST);
    slide(world);
    expect(s.x[1]).toBe(maxX);
    applyStun(world, new EventSink(0), 0, 1, 12); // a free victim: new combo
    expect(s.arcade[E(1, ArcadeE.wallBounced)]).toBe(0);
  });

  it('clamps both axes to the arena (the bounds-y typo is fixed in Arcade)', () => {
    const world = duel('sindarosa', 'pax');
    const s = world.state;
    s.y[1] = world.arena.y + 5;
    s.arcade[E(1, ArcadeE.wallBounced)] = 1;
    setKnockback(s, 1, KNOCKBACK_Q4[HitStrength.super], NORTH);
    slide(world);
    expect(s.y[1]).toBe(world.arena.y);
    // Walking into the top wall holds y too (Classic restores only x).
    s.x[0] = world.arena.x + 2;
    s.y[0] = world.arena.y + 2;
    for (let t = 0; t < 5; t++) step(world, [Cmd.up | Cmd.left, 0]);
    expect([s.x[0], s.y[0], s.dir[0]]).toEqual([world.arena.x + 2, world.arena.y + 2, WEST]);
  });
});

describe('stun immunity after a stun ends (SIM_VERSION 98)', () => {
  const LATE = 500;
  /** A fireball hit on a victim whose last stun ended `ago` ticks before the hit tick `at`; returns [stunned after the hit, hp lost, kb]. */
  function hitAfter(ago: number, at: number): [boolean, number, number] {
    const world = duel('fiara', 'pax');
    const s = world.state;
    s.arcade[GAME_TICK] = LATE;
    s.arcade[E(1, ArcadeE.stunUntil)] = at - ago;
    const hp = s.hp[1] ?? 0;
    firstHit(world, Cmd.secondary);
    return [isStunned(s, 1), hp - (s.hp[1] ?? 0), Math.abs(s.arcade[E(1, ArcadeE.kbVx)] ?? 0)];
  }
  const hitTick = (): number => {
    const world = duel('fiara', 'pax');
    world.state.arcade[GAME_TICK] = LATE;
    return firstHit(world, Cmd.secondary)[0];
  };

  it('a hit inside the window lands (damage, knockback) without a stun; at exactly STUN_IMMUNE_TICKS it stuns', () => {
    const at = hitTick();
    const [inStun, inDmg, inKb] = hitAfter(STUN_IMMUNE_TICKS - 1, at);
    expect([inStun, inDmg > 0, inKb > 0]).toEqual([false, true, true]);
    expect(hitAfter(STUN_IMMUNE_TICKS, at)[0]).toBe(true);
    expect(hitAfter(0, at)[0]).toBe(false);
  });

  it('a cap recovery opens the window too', () => {
    const world = duel('sindarosa', 'pax');
    const s = world.state;
    const sink = new EventSink(0);
    s.arcade[GAME_TICK] = LATE;
    for (let i = 0; i < 5; i++) applyStun(world, sink, 0, 1, 20); // juggle cap ends the chain at the 5th hit
    expect(isStunned(s, 1)).toBe(false);
    expect(stunImmune(s, 1)).toBe(true);
    s.arcade[GAME_TICK] = LATE + STUN_IMMUNE_TICKS;
    expect(stunImmune(s, 1)).toBe(false);
  });

  it('is never true in Classic, before a first stun, or while stunned', () => {
    expect(stunImmune(duel('fiara', 'pax', false).state, 1)).toBe(false);
    const world = duel('fiara', 'pax');
    expect(stunImmune(world.state, 1)).toBe(false);
    applyStun(world, new EventSink(0), 0, 1, 40);
    expect(stunImmune(world.state, 1)).toBe(false);
  });

  it('parry and guard break keep their stun inside the window', () => {
    // Both call applyStun directly (guard.ts), which has no immunity check; the hit path is the only gate.
    const world = duel('sindarosa', 'pax');
    const s = world.state;
    s.arcade[GAME_TICK] = LATE;
    s.arcade[E(1, ArcadeE.stunUntil)] = LATE - 3;
    applyStun(world, new EventSink(0), 0, 1, 60);
    expect(isStunned(s, 1)).toBe(true);
  });

  it('property: a plain hit stuns iff the last stun ended STUN_IMMUNE_TICKS or more ago', () => {
    const at = hitTick();
    fc.assert(fc.property(fc.integer({ min: 0, max: 60 }), (ago) => {
      expect(hitAfter(ago, at)[0]).toBe(ago >= STUN_IMMUNE_TICKS);
    }), { numRuns: 25, seed: 0x98 });
  });
});

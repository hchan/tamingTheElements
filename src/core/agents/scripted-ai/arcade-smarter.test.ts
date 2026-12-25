import { describe, expect, it } from 'vitest';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { Cmd } from '../../sim/commands';
import { createMatch } from '../../sim/match';
import { skipIntro } from '../../sim/systems/arcade/round-testkit';
import { ARCADE_E, ArcadeE } from '../../sim/state';
import { createObservationView, type ArcadeView } from '../agent';
import { ArcadeTactics } from './arcade';
import { now } from '../../sim/clock';
import { AI_EASY, AI_HARD, AI_NORMAL, ARCADE_AI_DODGE_AT, ARCADE_AI_EMBER_PX, ARCADE_AI_FAR_PX, ARCADE_AI_LOOKAHEAD, DODGE, NO_PLAN, ZONER, chargeSensible, cleanseSensible, elementalSensible, guardReflex, sidestepBit, soonestShot, spacingBit, tagChoice, weatherSensible, zoneStep } from './arcade-ai';
import { SETUP, fighter, FREE, view, shotIn } from './arcade-test-kit';

describe('smarter Arcade play (WP-arcade-ai-smarter, FUN-DESIGN 2.21)', () => {
  const pf = { x: 0, y: 0, w: 1000, h: 800 };

  it('soonestShot picks the first hit within the bound, else undefined', () => {
    const self = fighter(200, 300);
    expect(soonestShot(self, [shotIn(12), shotIn(5)], ARCADE_AI_LOOKAHEAD)?.t).toBe(5);
    expect(soonestShot(self, [shotIn(12)], ARCADE_AI_LOOKAHEAD)?.shot).toEqual(shotIn(12));
    expect(soonestShot(self, [shotIn(12)], 10)).toBeUndefined();
    expect(soonestShot(self, [], ARCADE_AI_LOOKAHEAD)).toBeUndefined();
  });

  it('guardReflex needs a hit within 3 ticks, an armed draw and 40 ticks since the last reflex', () => {
    expect(guardReflex(3, 100, -1000, true)).toBe(true);
    expect(guardReflex(4, 100, -1000, true)).toBe(false);
    expect(guardReflex(3, 100, -1000, false)).toBe(false);
    expect(guardReflex(3, 139, 100, true)).toBe(false); // no spam
    expect(guardReflex(3, 140, 100, true)).toBe(true);
  });

  it('sidestepBit leaves the line away from the shot, flips at a wall, is 0 for melee', () => {
    const self = fighter(200, 300);
    expect(sidestepBit(self, { x: 500, y: 320, w: 20, h: 20, vx: -8, vy: 0 }, pf)).toBe(Cmd.down); // shot above the centre line... self lower
    expect(sidestepBit(self, { x: 500, y: 350, w: 20, h: 20, vx: -8, vy: 0 }, pf)).toBe(Cmd.up);
    expect(sidestepBit(fighter(200, 700), { x: 500, y: 700, w: 20, h: 20, vx: -8, vy: 0 }, pf)).toBe(Cmd.up); // wall below: flips
    expect(sidestepBit(self, { x: 200, y: 0, w: 20, h: 20, vx: 0, vy: 8 }, pf)).toBe(Cmd.right); // vertical shot: sideways, the centre line is the self box centre or right of it
    expect(sidestepBit(self, { x: 500, y: 320, w: 40, h: 40, vx: 0, vy: 0 }, pf)).toBe(0); // melee box
    expect(sidestepBit(fighter(0, 0), { x: 500, y: 0, w: 20, h: 20, vx: -8, vy: 0 }, { x: 0, y: 0, w: 100, h: 100 })).toBe(0); // no room
  });

  it('zoneStep: a ranged hero loses its step towards a foe inside the band and backs off when close, shots and far foes pass', () => {
    const me = fighter(800, 300);
    expect(zoneStep(me, fighter(1100, 300), Cmd.right, pf, false)).toBe(Cmd.left); // 300 px: no walking in, backs off
    expect(zoneStep(me, fighter(1100, 300), Cmd.right | Cmd.up, pf, false)).toBe(Cmd.up); // another step stays
    expect(zoneStep(me, fighter(1400, 300), Cmd.right, pf, false)).toBe(0); // 600 px: holds
    expect(zoneStep(me, fighter(1700, 300), Cmd.right, pf, false)).toBe(Cmd.right); // beyond the band: unchanged
    expect(zoneStep(me, fighter(1100, 300), Cmd.right | Cmd.primary, pf, false)).toBe(Cmd.right | Cmd.primary);
    expect(zoneStep(me, fighter(1100, 300), Cmd.right, pf, true)).toBe(Cmd.right); // a stunned foe is pressed
  });

  it('zoning is off while a living tag partner exists (2v2 rounds ran to the timer at SIM_VERSION 44-47)', () => {
    const self = fighter(800, 300);
    const opp = fighter(1100, 300);
    const solo = new ArcadeTactics(AI_NORMAL, ZONER).apply(view({ partnerPm: -1 }, 0, self, opp), Cmd.right);
    const duo = new ArcadeTactics(AI_NORMAL, ZONER).apply(view({ partnerPm: 600 }, 0, self, opp), Cmd.right);
    expect(solo & Cmd.right).toBe(0); // alone: the zoning clamp removes the step in
    expect(duo & Cmd.right).toBe(Cmd.right); // with a partner to tag in: it keeps closing
  });

  it('spacingBit: ranged backs off inside 200 px (when there is room), melee closes in beyond 320 px', () => {
    expect(spacingBit(fighter(400, 300), fighter(500, 300), true, pf)).toBe(Cmd.left);
    expect(spacingBit(fighter(400, 300), fighter(300, 300), true, pf)).toBe(Cmd.right);
    expect(spacingBit(fighter(400, 300), fighter(700, 300), true, pf)).toBe(0); // in range
    expect(spacingBit(fighter(20, 300), fighter(120, 300), true, pf)).toBe(0); // cornered
    expect(spacingBit(fighter(100, 300), fighter(600, 300), false, pf)).toBe(Cmd.right);
    expect(spacingBit(fighter(100, 300), fighter(100, 700), false, pf)).toBe(Cmd.down);
    expect(spacingBit(fighter(100, 300), fighter(300, 300), false, pf)).toBe(0);
  });

  it('chargeSensible, weatherSensible and tagChoice', () => {
    expect(chargeSensible(true, false)).toBe(true);
    expect(chargeSensible(true, true)).toBe(false);
    expect(chargeSensible(false, false)).toBe(false);
    expect(weatherSensible(AI_NORMAL, false, 100)).toBe(false);
    expect(weatherSensible(AI_NORMAL, true, 900)).toBe(true);
    expect(weatherSensible(AI_HARD, false, 400)).toBe(true);
    expect(weatherSensible(AI_HARD, false, 600)).toBe(false);
    expect(tagChoice(AI_NORMAL, 0, 300, 800, -1)).toBe(1);
    expect(tagChoice(AI_NORMAL, 0, 300, 400, 900)).toBe(2);
    expect(tagChoice(AI_NORMAL, 5, 300, 800, -1)).toBe(0); // not ready
    expect(tagChoice(AI_NORMAL, 0, 400, 900, -1)).toBe(0); // not low enough on Normal
    expect(tagChoice(AI_HARD, 0, 400, 900, -1)).toBe(1); // Hard tags earlier
    expect(tagChoice(AI_HARD, 0, 400, 500, -1)).toBe(0); // bench not healthier enough
  });

  it('Hard: a guard reflex parries a projectile 3 ticks away, once per 40 ticks; a dodge dashes sideways', () => {
    const hard = new ArcadeTactics(AI_HARD, ZONER);
    const cmd = Cmd.primary | Cmd.left;
    // Plan NO_PLAN so only the reflex can act; armed (mem[12] = 1).
    hard.load({ mem: [-1, 0, 0, 0, NO_PLAN, 9, ZONER, 0, 0, 0, 200, -1000, 1], rng: null });
    expect(hard.apply(view({ shots: [shotIn(5)] }, 10), cmd)).toBe(cmd);
    expect(hard.apply(view({ shots: [shotIn(3)] }, 11), cmd)).toBe(Cmd.guard);
    expect(hard.apply(view({ shots: [shotIn(2)] }, 12), cmd)).toBe(cmd); // not again within 40 ticks
    const dodge = new ArcadeTactics(AI_HARD, ZONER);
    dodge.load({ mem: [-1, 0, 0, 0, DODGE, ARCADE_AI_DODGE_AT, ZONER], rng: null });
    const side = dodge.apply(view({ shots: [{ ...shotIn(ARCADE_AI_DODGE_AT), y: 320 }] }, 10), cmd);
    expect(side & Cmd.dash).toBe(Cmd.dash);
    expect(side & (Cmd.up | Cmd.down)).not.toBe(0);
    expect(side & Cmd.right).toBe(0);
  });

  it('Easy and Classic skip all of it', () => {
    const easy = new ArcadeTactics(AI_EASY, ZONER);
    easy.load({ mem: [-1, 0, 0, 0, NO_PLAN, 9, ZONER, 0, 0, 0, 200, -1000, 1], rng: null });
    expect(easy.apply(view({ shots: [shotIn(3)] }, 11, fighter(200, 300), fighter(300, 300)), Cmd.primary | Cmd.left)).toBe(Cmd.primary | Cmd.left);
    expect(new ArcadeTactics(AI_HARD, ZONER).apply(view(undefined, 0), Cmd.up)).toBe(Cmd.up);
  });
});

describe('the Arcade AI uses its elemental ability (FUN-DESIGN 2.24)', () => {
  const ready = (elemKind: number, more: Partial<ArcadeView> = {}): ArcadeView => ({ ...FREE, elemKind, elemIn: 0, ...more });

  it('elementalSensible: Ember up close or on a stunned foe, Cleanse when held, Stoneskin under a super or low, Gale from afar', () => {
    expect(elementalSensible(AI_NORMAL, ready(1), 900, ARCADE_AI_EMBER_PX)).toBe(true);
    expect(elementalSensible(AI_NORMAL, ready(1), 900, ARCADE_AI_EMBER_PX + 1)).toBe(false);
    expect(elementalSensible(AI_NORMAL, ready(1, { oppStun: 5 }), 900, 600)).toBe(true);
    expect(elementalSensible(AI_NORMAL, ready(2), 900, 100)).toBe(false);
    expect(elementalSensible(AI_NORMAL, ready(2, { selfRooted: 30 }), 900, 100)).toBe(true);
    expect(elementalSensible(AI_NORMAL, ready(2, { selfSlowed: true }), 900, 100)).toBe(true);
    expect(elementalSensible(AI_NORMAL, ready(3), 900, 100)).toBe(false);
    expect(elementalSensible(AI_NORMAL, ready(3), 499, 100)).toBe(true);
    expect(elementalSensible(AI_NORMAL, ready(3, { oppSuperActive: true }), 900, 100)).toBe(true);
    expect(elementalSensible(AI_NORMAL, ready(4), 900, ARCADE_AI_FAR_PX)).toBe(false);
    expect(elementalSensible(AI_HARD, ready(4), 900, ARCADE_AI_FAR_PX + 1)).toBe(true);
    expect(elementalSensible(AI_NORMAL, ready(5), 100, 100)).toBe(false); // void: none
    expect(elementalSensible(AI_NORMAL, { ...ready(1), elemIn: 3 }, 900, 0)).toBe(false); // cooling down
    expect(elementalSensible(AI_NORMAL, { ...ready(1), elemIn: -1 }, 900, 0)).toBe(false);
    expect(elementalSensible(AI_EASY, ready(1, { oppStun: 5 }), 100, 0)).toBe(false); // Easy never
  });

  it('cleanseSensible: ready and rooted or slowed, Normal and Hard only', () => {
    const held = { ...FREE, cleanseIn: 0, selfRooted: 20 };
    expect(cleanseSensible(AI_NORMAL, held)).toBe(true);
    expect(cleanseSensible(AI_HARD, { ...held, selfRooted: 0, selfSlowed: true })).toBe(true);
    expect(cleanseSensible(AI_NORMAL, { ...held, selfRooted: 0 })).toBe(false); // nothing to cleanse
    expect(cleanseSensible(AI_NORMAL, { ...held, cleanseIn: 4 })).toBe(false); // cooling down
    expect(cleanseSensible(AI_EASY, held)).toBe(false);
  });

  it('apply adds Cmd.cleanse on a fresh edge when held, in the fight only', () => {
    const held = { cleanseIn: 0, selfRooted: 20 };
    expect(new ArcadeTactics(AI_NORMAL, ZONER).apply(view(held), 0) & Cmd.cleanse).toBe(Cmd.cleanse);
    expect(new ArcadeTactics(AI_NORMAL, ZONER).apply(view({ ...held, prevCmd: Cmd.cleanse }), 0) & Cmd.cleanse).toBe(0);
    expect(new ArcadeTactics(AI_NORMAL, ZONER).apply(view({ ...held, phase: 0 }), 0) & Cmd.cleanse).toBe(0);
    expect(new ArcadeTactics(AI_NORMAL, ZONER).apply(view({ ...held, selfStun: 4 }), 0) & Cmd.cleanse).toBe(0);
  });

  it('with a partner, the Cleanse press lets go of Down (Down + Cleanse is the partner version) and the bench heal waits', () => {
    const held = { cleanseIn: 0, selfRooted: 20, partnerPm: 900 };
    const bits = Cmd.cleanse | Cmd.down;
    expect(new ArcadeTactics(AI_NORMAL, ZONER).apply(view(held), Cmd.down) & bits).toBe(Cmd.cleanse);
    const healToo = new ArcadeTactics(AI_NORMAL, ZONER, false, ['none', 'none'], true).apply(view({ ...held, benchHealIn: 0, partnerPm: 250 }), 0);
    expect(healToo & (bits | Cmd.elemental)).toBe(Cmd.cleanse);
    expect(new ArcadeTactics(AI_NORMAL, ZONER).apply(view({ ...held, partnerPm: -1 }), Cmd.down) & bits).toBe(bits); // 1v1: unchanged
  });

  it('apply adds Cmd.elemental on a fresh edge in the fight only', () => {
    const gale = { elemKind: 4, elemIn: 0 }; // the default fighters are 500 px apart
    expect(new ArcadeTactics(AI_NORMAL, ZONER).apply(view(gale), 0) & Cmd.elemental).toBe(Cmd.elemental);
    expect(new ArcadeTactics(AI_NORMAL, ZONER).apply(view({ ...gale, prevCmd: Cmd.elemental }), 0) & Cmd.elemental).toBe(0);
    expect(new ArcadeTactics(AI_NORMAL, ZONER).apply(view({ ...gale, phase: 0 }), 0) & Cmd.elemental).toBe(0);
    expect(new ArcadeTactics(AI_NORMAL, ZONER).apply(view({ ...gale, selfStun: 4 }), 0) & Cmd.elemental).toBe(0);
    expect(new ArcadeTactics(AI_EASY, ZONER).apply(view(gale), 0) & Cmd.elemental).toBe(0);
    expect(new ArcadeTactics(AI_NORMAL, ZONER).apply(view({ ...gale, elemIn: 9 }), 0) & Cmd.elemental).toBe(0);
  });

  it('the view reports the hero element, the cooldown, own root and slow (Arcade match)', () => {
    const world = skipIntro(createMatch({ ...SETUP, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true } }));
    const s = world.state;
    const g = now(s);
    const v = createObservationView(world, 0).arcade;
    expect([v?.elemKind, v?.elemIn, v?.selfRooted, v?.selfSlowed]).toEqual([1, 0, 0, false]);
    const self = createObservationView(world, 0).self?.id ?? -1;
    s.arcade[self * ARCADE_E + ArcadeE.elemReadyAt] = g + 40;
    s.arcade[self * ARCADE_E + ArcadeE.rootUntil] = g + 12;
    s.arcade[self * ARCADE_E + ArcadeE.trapSlowUntil] = g + 5;
    const w = createObservationView(world, 0).arcade;
    expect([w?.elemIn, w?.selfRooted, w?.selfSlowed]).toEqual([40, 12, true]);
  });
});

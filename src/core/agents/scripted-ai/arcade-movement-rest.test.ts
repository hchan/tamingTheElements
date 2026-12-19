import { describe, expect, it } from 'vitest';
import { arcadePlayfield, CHARGE_AI_MIN_DIST, RoundPhase } from '../../data/arcade';
import { TrapKind } from '../../data/arcade-traps';
import { Cmd, type Command } from '../../sim/commands';
import { EntityFlag } from '../../sim/state';
import type { ArcadeView, FighterView, ObservationView, RockView, TrapView } from '../agent';
import { AI_EASY, AI_HARD, AI_NORMAL, ARCADE_AI_EASY_TRAP_BLIND, RUSHDOWN, ZONER } from './arcade-ai';
import { ARCADE_AI_TRAP_DASH_TICKS } from './arcade-ai-trap';
import { avoidTraps, footsies, runStep, slide, zone } from './arcade-movement';
import { FRESH, Mem, type Memory } from './arcade-memory';
import { ARCADE_AI_RUN_FAR_PX, ARCADE_AI_RUN_NEAR_PX, ARCADE_AI_RUN_STILL_TICKS, ARCADE_AI_SLIDE_TICKS, ARCADE_AI_STALE_TICKS } from './arcade-steer';

const PF = arcadePlayfield();

function fighter(x: number, y: number, flags = 0): FighterView {
  return { id: 0, x, y, w: 80, h: 80, hp: 100, maxHp: 100, flags, alive: true };
}

const rock = (x: number, y: number, w: number, h: number): RockView => ({ x, y, w, h });
const freshMem = (): Memory => [...FRESH] as Memory;

const FREE: ArcadeView = {
  meter: 0, oppMeter: 0, selfStun: 0, oppStun: 0, freeze: 0, combo: 0, oppCombo: 0, superActive: false, superId: 0, prevCmd: 0,
  primaryAge: -1, secondaryAge: -1, phase: RoundPhase.fight, shots: [], dashIn: 0, weatherIn: 0, chargeIn: -1, weatherCharge: 0, tagIn: 0,
  partnerPm: -1, partner2Pm: -1, rocks: [], snagSlot: -1, oppGuarding: false, oppRooted: 0, oppRootImmune: 0,
  traps: [], trapIn: 0, trapCount: 0, fireShot: false, elemKind: 0, elemIn: -1, cleanseIn: 1, selfRooted: 0, selfSlowed: false, oppSuperActive: false, hazard: undefined,
};

function view(self: FighterView | undefined, opp: FighterView | undefined, arcade: Partial<ArcadeView> = {}, tick = 0): ObservationView {
  return { side: 0, tick, self, opponent: opp, cooldowns: [0, 0, 0, 0], matchSeed: 0, arcade: { ...FREE, ...arcade } };
}

/** Self at (100, 300); the foe's x sets the centre distance along the row. */
const ME = fighter(100, 300);
const foeAt = (dist: number, flags = 0): FighterView => fighter(100 + dist, 300, flags);

describe('zone', () => {
  const run = (cmd: Command, arcade: Partial<ArcadeView> = {}, dist = 300, level: typeof AI_EASY | typeof AI_NORMAL | typeof AI_HARD = AI_NORMAL, tick = 0, self: FighterView = ME): Command =>
    zone(level, freshMem(), view(self, foeAt(dist), arcade, tick), { ...FREE, ...arcade }, cmd);

  it('takes the step towards a close foe and backs off when nothing else moves', () => {
    expect(run(Cmd.right)).toBe(Cmd.left); // inside ZONE_MIN (500): towards goes, backs off
    expect(run(Cmd.right | Cmd.up)).toBe(Cmd.up); // another step stays, no back-off
  });

  it('only drops the step towards inside the hold band (500 to 760) and leaves farther cmds alone', () => {
    expect(run(Cmd.right, {}, 600)).toBe(0);
    expect(run(Cmd.right, {}, 800)).toBe(Cmd.right);
  });

  it('is off for Easy, a melee hero (charge), and a hero with a living partner', () => {
    expect(run(Cmd.right, {}, 300, AI_EASY)).toBe(Cmd.right);
    expect(run(Cmd.right, { chargeIn: 0 })).toBe(Cmd.right);
    expect(run(Cmd.right, { partnerPm: 0 })).toBe(Cmd.right);
  });

  it('is off outside the fight, while stunned, in a super, or frozen', () => {
    expect(run(Cmd.right, { phase: RoundPhase.intro })).toBe(Cmd.right);
    expect(run(Cmd.right, { selfStun: 1 })).toBe(Cmd.right);
    expect(run(Cmd.right, { superActive: true })).toBe(Cmd.right);
    expect(run(Cmd.right, {}, 300, AI_NORMAL, 0, fighter(100, 300, EntityFlag.frozen))).toBe(Cmd.right);
  });

  it('is off in a stale fight (ARCADE_AI_STALE_TICKS without an hp change)', () => {
    expect(run(Cmd.right, {}, 300, AI_NORMAL, ARCADE_AI_STALE_TICKS - 1)).toBe(Cmd.left);
    expect(run(Cmd.right, {}, 300, AI_NORMAL, ARCADE_AI_STALE_TICKS)).toBe(Cmd.right);
  });

  it('measures staleness from the last hp change in memory', () => {
    const mem = freshMem();
    mem[Mem.hpChangeAt] = 500;
    expect(zone(AI_NORMAL, mem, view(ME, foeAt(300), {}, 800), FREE, Cmd.right)).toBe(Cmd.left);
    expect(zone(AI_NORMAL, mem, view(ME, foeAt(300), {}, 900), FREE, Cmd.right)).toBe(Cmd.right);
  });

  it('leaves dash, guard, super, charge, trap and run commands alone', () => {
    for (const bit of [Cmd.dash, Cmd.guard, Cmd.super, Cmd.charge, Cmd.trap, Cmd.run]) expect(run(bit | Cmd.right)).toBe(bit | Cmd.right);
  });

  it('keeps a shot (attack commands are left to the zoning helper)', () => {
    expect(run(Cmd.primary | Cmd.right)).toBe(Cmd.primary | Cmd.right);
  });

  it('presses on a stunned or rooted foe (no back-off)', () => {
    expect(run(Cmd.right, { oppStun: 5 })).toBe(Cmd.right);
    expect(run(Cmd.right, { oppRooted: 5 })).toBe(Cmd.right);
  });

  it('returns cmd when either fighter is missing', () => {
    expect(zone(AI_NORMAL, freshMem(), view(undefined, foeAt(300)), FREE, Cmd.right)).toBe(Cmd.right);
    expect(zone(AI_NORMAL, freshMem(), view(ME, undefined), FREE, Cmd.right)).toBe(Cmd.right);
  });

  it('runs for Hard too', () => {
    expect(run(Cmd.right, {}, 300, AI_HARD)).toBe(Cmd.left);
  });
});

describe('footsies', () => {
  const run = (cmd: Command, arcade: Partial<ArcadeView> = {}, dist = 700, level: typeof AI_EASY | typeof AI_NORMAL | typeof AI_HARD = AI_HARD, tick = 1, opp: FighterView | undefined = foeAt(dist), self: FighterView | undefined = ME): Command =>
    footsies(level, freshMem(), view(self, opp, arcade, tick), { ...FREE, ...arcade }, cmd);

  it('is Hard only', () => {
    expect(run(0, {}, 700, AI_HARD)).toBe(Cmd.right);
    expect(run(0, {}, 700, AI_NORMAL)).toBe(0);
    expect(run(0, {}, 700, AI_EASY)).toBe(0);
  });

  it('closes in on a foe beyond 620 px for an idle ranged hero, and not at 620', () => {
    expect(run(0, {}, 621)).toBe(Cmd.right);
    expect(run(0, {}, 620)).toBe(0);
    expect(run(0, {}, 760)).toBe(0); // outside the zoning hold band
  });

  it('does not close in on a ranged hero with a living partner, but a melee one is not blocked by it', () => {
    expect(run(0, { partnerPm: 0 })).toBe(0);
    const frozenFoe = foeAt(200, EntityFlag.frozen);
    expect(run(0, { partnerPm: 0, chargeIn: 0 }, 200, AI_HARD, 1, frozenFoe)).toBe(Cmd.right | Cmd.primary);
  });

  it('is off outside the fight, while stunned, in a super, frozen, or stale', () => {
    expect(run(0, { phase: RoundPhase.intro })).toBe(0);
    expect(run(0, { selfStun: 1 })).toBe(0);
    expect(run(0, { superActive: true })).toBe(0);
    expect(run(0, {}, 700, AI_HARD, 1, undefined, fighter(100, 300, EntityFlag.frozen))).toBe(0);
    expect(run(0, {}, 700, AI_HARD, ARCADE_AI_STALE_TICKS - 1)).toBe(Cmd.right);
    expect(run(0, {}, 700, AI_HARD, ARCADE_AI_STALE_TICKS)).toBe(0);
  });

  it('returns cmd when either fighter is missing', () => {
    expect(run(Cmd.left, {}, 700, AI_HARD, 1, undefined)).toBe(Cmd.left);
    expect(run(Cmd.left, {}, 700, AI_HARD, 1, foeAt(700), undefined)).toBe(Cmd.left);
  });

  it('punishes a frozen foe in reach with a melee step and primary press', () => {
    const frozenFoe = foeAt(200, EntityFlag.frozen);
    expect(run(0, { chargeIn: 0 }, 200, AI_HARD, 1, frozenFoe)).toBe(Cmd.right | Cmd.primary);
  });

  it('does not punish when the foe is stunned, rooted or in a combo', () => {
    const frozenFoe = foeAt(200, EntityFlag.frozen);
    expect(run(0, { chargeIn: 0, oppStun: 3 }, 200, AI_HARD, 1, frozenFoe)).toBe(0);
    expect(run(0, { chargeIn: 0, oppRooted: 3 }, 200, AI_HARD, 1, frozenFoe)).toBe(0);
    expect(run(0, { chargeIn: 0, combo: 1 }, 200, AI_HARD, 1, frozenFoe)).toBe(0);
    expect(run(0, { chargeIn: 0, oppCombo: 1 }, 200, AI_HARD, 1, frozenFoe)).toBe(0);
    expect(run(0, { chargeIn: 0 }, 200, AI_HARD, 1, foeAt(200))).toBe(0); // not frozen
  });

  it('passes the tick and the previous command to the jitter hold', () => {
    // A reversal from left to right is held to the old step except on a multiple of 8.
    expect(run(Cmd.right, { prevCmd: Cmd.left }, 300, AI_HARD, 1)).toBe(Cmd.left);
    expect(run(Cmd.right, { prevCmd: Cmd.left }, 300, AI_HARD, 8)).toBe(Cmd.right);
    expect(run(Cmd.right, { prevCmd: Cmd.right }, 300, AI_HARD, 1)).toBe(Cmd.right);
  });
});

describe('runStep', () => {
  const away = { runIn: 0, runAway: true };
  const call = (mem: Memory, cmd: Command, arcade: Partial<ArcadeView>, self: FighterView, opp: FighterView, level: typeof AI_EASY | typeof AI_NORMAL | typeof AI_HARD = AI_NORMAL, tick = 0): Command =>
    runStep(level, mem, view(self, opp, arcade, tick), { ...FREE, ...arcade }, cmd);
  // Mid-field so that the away step is never cornered.
  const mid = fighter(900, 300);

  it('does nothing without a run (runIn undefined) and leaves memory untouched', () => {
    const mem = freshMem();
    expect(call(mem, Cmd.left, {}, mid, fighter(1000, 300))).toBe(Cmd.left);
    expect(mem[Mem.runX]).toBe(FRESH[Mem.runX]);
  });

  it('records the position for the stillness test every call, even for Easy', () => {
    const mem = freshMem();
    expect(call(mem, Cmd.left, away, mid, fighter(1000, 300), AI_EASY)).toBe(Cmd.left);
    expect(mem[Mem.runX]).toBe(900);
    expect(mem[Mem.runY]).toBe(300);
  });

  it('counts free ticks without movement while running, and resets on movement or when not running', () => {
    const mem = freshMem();
    mem[Mem.runX] = 900;
    mem[Mem.runY] = 300;
    call(mem, 0, { ...away, running: true }, mid, fighter(1000, 300));
    expect(mem[Mem.runStill]).toBe(1);
    call(mem, 0, { ...away, running: true }, mid, fighter(1000, 300));
    expect(mem[Mem.runStill]).toBe(2);
    call(mem, 0, { ...away, running: true }, fighter(890, 300), fighter(1000, 300));
    expect(mem[Mem.runStill]).toBe(0);
    mem[Mem.runStill] = 5;
    call(mem, 0, away, mid, fighter(1000, 300));
    expect(mem[Mem.runStill]).toBe(0);
  });

  it('does not count stillness while stunned or while the game is frozen', () => {
    const mem = freshMem();
    mem[Mem.runX] = 900;
    mem[Mem.runY] = 300;
    mem[Mem.runStill] = 3;
    call(mem, 0, { ...away, running: true, selfStun: 1 }, mid, fighter(1000, 300));
    expect(mem[Mem.runStill]).toBe(3);
    call(mem, 0, { ...away, running: true, freeze: 1 }, mid, fighter(1000, 300));
    expect(mem[Mem.runStill]).toBe(3);
  });

  it('while running, drops the direction bits but keeps attacks', () => {
    const running = { ...away, running: true };
    expect(call(freshMem(), Cmd.left | Cmd.primary, running, mid, fighter(1000, 300))).toBe(Cmd.primary);
    expect(call(freshMem(), Cmd.left, { ...running, runAway: false }, mid, fighter(1000, 300))).toBe(0);
  });

  it('while running, leaves a busy command alone', () => {
    const running = { ...away, running: true, oppStun: 5 };
    for (const bit of [Cmd.dash, Cmd.guard, Cmd.super, Cmd.charge, Cmd.trap, Cmd.swap1, Cmd.swap2, Cmd.weather]) {
      expect(call(freshMem(), bit, running, mid, fighter(1000, 300))).toBe(bit);
    }
  });

  it('while running, a stunned foe ends the run with one direction press (its own, else towards the foe)', () => {
    const stunned = { ...away, running: true, oppStun: 5 };
    expect(call(freshMem(), 0, stunned, mid, fighter(1000, 300))).toBe(Cmd.right);
    expect(call(freshMem(), Cmd.up | Cmd.primary, stunned, mid, fighter(1000, 300))).toBe(Cmd.up | Cmd.primary);
    expect(call(freshMem(), 0, stunned, mid, fighter(900, 300))).toBe(Cmd.left); // overlapped: no direction, left as a fallback
  });

  it('a stunned foe ends a melee run too', () => {
    expect(call(freshMem(), 0, { runIn: 0, running: true, oppStun: 5, runAway: false }, mid, fighter(1000, 300))).toBe(Cmd.right);
  });

  it('a ranged run ends when the foe is past ARCADE_AI_RUN_FAR_PX, and not before', () => {
    const running = { ...away, running: true };
    const far = fighter(900 - ARCADE_AI_RUN_FAR_PX - 1, 300);
    expect(call(freshMem(), 0, running, mid, far)).toBe(Cmd.left);
    expect(call(freshMem(), 0, running, mid, fighter(900 - ARCADE_AI_RUN_FAR_PX, 300))).toBe(0);
    // A melee run (not away) is not ended by distance.
    expect(call(freshMem(), 0, { ...running, runAway: false }, mid, far)).toBe(0);
  });

  it('a ranged run ends when cornered', () => {
    expect(call(freshMem(), 0, { ...away, running: true }, fighter(4, 300), fighter(200, 300))).toBe(Cmd.right);
  });

  it('a ranged run ends after ARCADE_AI_RUN_STILL_TICKS still ticks and resets the counter', () => {
    const mem = freshMem();
    mem[Mem.runX] = 900;
    mem[Mem.runY] = 300;
    mem[Mem.runStill] = ARCADE_AI_RUN_STILL_TICKS - 2;
    expect(call(mem, 0, { ...away, running: true }, mid, fighter(1000, 300))).toBe(0); // 9 still ticks
    expect(call(mem, 0, { ...away, running: true }, mid, fighter(1000, 300))).toBe(Cmd.right); // the 10th
    expect(mem[Mem.runStill]).toBe(0);
  });

  describe('starting a run', () => {
    it('a ranged hero runs away from a foe within ARCADE_AI_RUN_NEAR_PX, dropping its steps', () => {
      expect(call(freshMem(), Cmd.left, away, mid, fighter(900 + ARCADE_AI_RUN_NEAR_PX, 300))).toBe(Cmd.run);
      expect(call(freshMem(), Cmd.up | Cmd.primary, away, mid, fighter(1000, 300))).toBe(Cmd.run | Cmd.primary);
      expect(call(freshMem(), 0, away, mid, fighter(900 + ARCADE_AI_RUN_NEAR_PX + 1, 300))).toBe(0);
    });

    it('is off for Easy', () => {
      expect(call(freshMem(), 0, away, mid, fighter(1000, 300), AI_EASY)).toBe(0);
    });

    it('never starts for a Rushdown hero or when cornered', () => {
      const rush = freshMem();
      rush[Mem.style] = RUSHDOWN;
      expect(call(rush, 0, away, mid, fighter(1000, 300))).toBe(0);
      const zoner = freshMem();
      zoner[Mem.style] = ZONER;
      expect(call(zoner, 0, away, mid, fighter(1000, 300))).toBe(Cmd.run);
      expect(call(freshMem(), 0, away, fighter(4, 300), fighter(200, 300))).toBe(0);
    });

    it('is blocked by a busy command, a run on cooldown, a run pressed last tick, or the wrong phase', () => {
      for (const bit of [Cmd.dash, Cmd.guard, Cmd.super, Cmd.charge, Cmd.trap, Cmd.swap1, Cmd.swap2, Cmd.weather]) {
        expect(call(freshMem(), bit, away, mid, fighter(1000, 300))).toBe(bit);
      }
      expect(call(freshMem(), 0, { ...away, runIn: 4 }, mid, fighter(1000, 300))).toBe(0);
      expect(call(freshMem(), 0, { ...away, prevCmd: Cmd.run }, mid, fighter(1000, 300))).toBe(0);
      expect(call(freshMem(), 0, { ...away, phase: RoundPhase.intro }, mid, fighter(1000, 300))).toBe(0);
    });

    it('is blocked while not free (stunned, in a super, frozen, rooted) or against a stunned foe', () => {
      expect(call(freshMem(), 0, { ...away, selfStun: 1 }, mid, fighter(1000, 300))).toBe(0);
      expect(call(freshMem(), 0, { ...away, superActive: true }, mid, fighter(1000, 300))).toBe(0);
      expect(call(freshMem(), 0, away, fighter(900, 300, EntityFlag.frozen), fighter(1000, 300))).toBe(0);
      expect(call(freshMem(), 0, { ...away, selfRooted: 3 }, mid, fighter(1000, 300))).toBe(0);
      expect(call(freshMem(), 0, { ...away, oppStun: 3 }, mid, fighter(1000, 300))).toBe(0);
    });

    it('is blocked in a stale fight', () => {
      expect(call(freshMem(), 0, away, mid, fighter(1000, 300), AI_NORMAL, ARCADE_AI_STALE_TICKS - 1)).toBe(Cmd.run);
      expect(call(freshMem(), 0, away, mid, fighter(1000, 300), AI_NORMAL, ARCADE_AI_STALE_TICKS)).toBe(0);
    });

    it('a melee hero runs in from CHARGE_AI_MIN_DIST while its charge is on cooldown', () => {
      const melee = { runIn: 0, chargeIn: 30 };
      expect(call(freshMem(), Cmd.left, melee, mid, fighter(900 + CHARGE_AI_MIN_DIST, 300))).toBe(Cmd.run);
      expect(call(freshMem(), 0, melee, mid, fighter(900 + CHARGE_AI_MIN_DIST - 1, 300))).toBe(0);
      expect(call(freshMem(), 0, { runIn: 0, chargeIn: 0 }, mid, fighter(1500, 300))).toBe(0); // charge ready: it charges instead
      expect(call(freshMem(), 0, { runIn: 0, chargeIn: -1 }, mid, fighter(1500, 300))).toBe(0);
    });
  });
});

describe('slide', () => {
  const SELF = fighter(500, 300); // x 500..580, y 300..380
  const FAR = fighter(1500, 300);

  it('leaves a clear move, guard and super alone', () => {
    const mem = freshMem();
    expect(slide(AI_NORMAL, mem, 0, SELF, FAR, [], Cmd.right, false)).toBe(Cmd.right);
    expect(slide(AI_NORMAL, mem, 0, SELF, FAR, [rock(585, 300, 60, 80)], Cmd.guard | Cmd.right, false)).toBe(Cmd.guard | Cmd.right);
    expect(slide(AI_HARD, mem, 0, SELF, FAR, [rock(585, 300, 60, 80)], Cmd.super | Cmd.right, false)).toBe(Cmd.super | Cmd.right);
    expect(mem[Mem.slideBits]).toBe(0);
  });

  it('leaves a fighter already inside a rock alone', () => {
    expect(slide(AI_NORMAL, freshMem(), 0, SELF, FAR, [rock(520, 320, 20, 20), rock(585, 300, 60, 80)], Cmd.right, false)).toBe(Cmd.right);
  });

  it('leaves a command with no move and no attack alone', () => {
    expect(slide(AI_NORMAL, freshMem(), 0, SELF, FAR, [rock(585, 300, 60, 80)], 0, false)).toBe(0);
  });

  it('slides along the free axis towards the nearer side of the rock, holding it for ARCADE_AI_SLIDE_TICKS', () => {
    const mem = freshMem();
    // Rock to the right, spanning y 280..400 evenly: a tie goes up.
    expect(slide(AI_NORMAL, mem, 10, SELF, FAR, [rock(585, 280, 60, 120)], Cmd.right, false)).toBe(Cmd.up);
    expect(mem[Mem.slideBits]).toBe(Cmd.up);
    expect(mem[Mem.slideUntil]).toBe(10 + ARCADE_AI_SLIDE_TICKS);
  });

  it('slides down round a rock whose nearer free side is below', () => {
    expect(slide(AI_NORMAL, freshMem(), 0, SELF, FAR, [rock(585, 220, 60, 120)], Cmd.right, false)).toBe(Cmd.down);
  });

  it('keeps the blocked move together with the slide when that step is free', () => {
    // The rock's top is at 378: up-right clears it (8 px up), plain right does not.
    expect(slide(AI_NORMAL, freshMem(), 0, SELF, FAR, [rock(585, 378, 60, 100)], Cmd.right, false)).toBe(Cmd.right | Cmd.up);
  });

  it('slides along the other axis for a vertical move', () => {
    // Rock below (x 575..635, top 385): down is blocked; the rock overlaps self only on its left, so left is the nearer way.
    expect(slide(AI_NORMAL, freshMem(), 0, SELF, FAR, [rock(575, 385, 60, 60)], Cmd.down, false)).toBe(Cmd.down | Cmd.left);
    // Rock below spanning x 480..560: the nearer side is right (toHi 60 < toLo 100).
    expect(slide(AI_NORMAL, freshMem(), 0, SELF, FAR, [rock(480, 385, 80, 60)], Cmd.down, false)).toBe(Cmd.right); // down|right still touches the rock: the bare slide
  });

  it('holds the slide on later ticks even when the command changes and no rock is in sight', () => {
    const mem = freshMem();
    slide(AI_NORMAL, mem, 10, SELF, FAR, [rock(585, 280, 60, 120)], Cmd.right, false);
    expect(slide(AI_NORMAL, mem, 15, SELF, FAR, [], Cmd.left | Cmd.primary, false)).toBe(Cmd.up | Cmd.primary);
    expect(slide(AI_NORMAL, mem, 10 + ARCADE_AI_SLIDE_TICKS, SELF, FAR, [], Cmd.left, false)).toBe(Cmd.left); // expired
    expect(mem[Mem.slideBits]).toBe(0);
  });

  it('ends a held slide early when its step is no longer free', () => {
    const mem = freshMem();
    mem[Mem.slideBits] = Cmd.up;
    mem[Mem.slideUntil] = 100;
    const atTop = fighter(500, PF.y);
    expect(slide(AI_NORMAL, mem, 50, atTop, FAR, [], Cmd.right, false)).toBe(Cmd.right);
    expect(mem[Mem.slideBits]).toBe(0);
  });

  it('weighs the rock against the whole fighter height when picking the side', () => {
    // Rock y 260..380: the fighter (300..380) is 120 px from clearing it upwards and 80 px downwards.
    expect(slide(AI_NORMAL, freshMem(), 0, SELF, FAR, [rock(585, 260, 60, 120)], Cmd.right, false)).toBe(Cmd.down);
  });

  it('leaves a fighter that already overlaps a rock to walk on as it is', () => {
    // A small rock under the fighter's bottom-left corner: sliding up would clear it, yet the fighter keeps its own move.
    const corner = rock(490, 376, 20, 20);
    expect(slide(AI_NORMAL, freshMem(), 0, SELF, FAR, [corner], Cmd.right, false)).toBe(Cmd.right);
  });

  it('treats the bottom and left walls as blocked slide steps', () => {
    const bottom = fighter(500, PF.y + PF.h - 80);
    expect(slide(AI_NORMAL, freshMem(), 0, bottom, FAR, [rock(585, 500, 60, 140)], Cmd.right, false)).toBe(Cmd.up);
    expect(slide(AI_HARD, freshMem(), 0, bottom, FAR, [rock(585, 500, 60, 140)], Cmd.right, false)).toBe(Cmd.up);
    const edge = fighter(3, 300);
    expect(slide(AI_NORMAL, freshMem(), 0, edge, FAR, [rock(-50, 378, 52, 100)], Cmd.left, false)).toBe(Cmd.up);
  });

  it('weighs the rock against the whole fighter width when sliding past a vertical move', () => {
    // Rock x 520..720 below the fighter (500..580): 60 px to clear it leftwards, 220 rightwards.
    expect(slide(AI_NORMAL, freshMem(), 0, SELF, FAR, [rock(520, 385, 200, 60)], Cmd.down, false)).toBe(Cmd.left);
  });

  it('Hard needs only 3 px of room at the left wall where Normal needs the full step', () => {
    const edge = fighter(3, 300);
    const below = [rock(30, 385, 100, 60)];
    expect(slide(AI_HARD, freshMem(), 0, edge, FAR, below, Cmd.down, false)).toBe(Cmd.left);
    expect(slide(AI_NORMAL, freshMem(), 0, edge, FAR, below, Cmd.down, false)).toBe(Cmd.right);
  });

  it('returns cmd and holds nothing when every slide is blocked', () => {
    const mem = freshMem();
    const top = fighter(500, PF.y);
    // Wall above, rock in front, rock below.
    const out = slide(AI_NORMAL, mem, 0, top, FAR, [rock(585, PF.y, 60, 80), rock(480, PF.y + 85, 100, 60)], Cmd.right, false);
    expect(out).toBe(Cmd.right);
    expect(mem[Mem.slideBits]).toBe(0);
  });

  it('refuses an attack down a line a rock cuts and slides round it', () => {
    const mem = freshMem();
    const foe = fighter(1100, 300);
    const cut = rock(800, 300, 40, 80);
    expect(slide(AI_NORMAL, mem, 0, SELF, foe, [cut], Cmd.primary, false)).toBe(Cmd.right | Cmd.up); // attack dropped, faces the foe's side
    expect(slide(AI_NORMAL, freshMem(), 0, SELF, foe, [], Cmd.primary, false)).toBe(Cmd.primary);
  });

  it('a tag team shoots on past a cut line from tick 64 of every 256', () => {
    const foe = fighter(1100, 300);
    const cut = rock(800, 300, 40, 80);
    expect(slide(AI_NORMAL, freshMem(), 63, SELF, foe, [cut], Cmd.primary, true)).toBe(Cmd.right | Cmd.up);
    expect(slide(AI_NORMAL, freshMem(), 64, SELF, foe, [cut], Cmd.primary, true)).toBe(Cmd.primary);
    expect(slide(AI_NORMAL, freshMem(), 255, SELF, foe, [cut], Cmd.primary, true)).toBe(Cmd.primary);
    expect(slide(AI_NORMAL, freshMem(), 256, SELF, foe, [cut], Cmd.primary, true)).toBe(Cmd.right | Cmd.up);
    expect(slide(AI_NORMAL, freshMem(), 64, SELF, foe, [cut], Cmd.primary, false)).toBe(Cmd.right | Cmd.up);
  });

  it('Normal and Easy let a dash through; Hard walks a dash into a rock round it', () => {
    const wall = [rock(585, 280, 60, 120)];
    expect(slide(AI_NORMAL, freshMem(), 0, SELF, FAR, wall, Cmd.dash | Cmd.right, false)).toBe(Cmd.dash | Cmd.right);
    expect(slide(AI_EASY, freshMem(), 0, SELF, FAR, wall, Cmd.dash | Cmd.right, false)).toBe(Cmd.dash | Cmd.right);
    expect(slide(AI_HARD, freshMem(), 0, SELF, FAR, wall, Cmd.dash | Cmd.right, false)).toBe(Cmd.up);
    expect(slide(AI_HARD, freshMem(), 0, SELF, FAR, [], Cmd.dash | Cmd.right, false)).toBe(Cmd.dash | Cmd.right);
  });

  it('Hard needs only 3 px of room at a wall where Normal needs the full 8 px step', () => {
    const nearTop = fighter(500, PF.y + 3);
    const block = [rock(585, PF.y + 60, 60, 80)];
    expect(slide(AI_HARD, freshMem(), 0, nearTop, FAR, block, Cmd.right, false)).toBe(Cmd.up);
    expect(slide(AI_NORMAL, freshMem(), 0, nearTop, FAR, block, Cmd.right, false)).toBe(Cmd.down);
  });
});

describe('avoidTraps', () => {
  // Self x 500..580; the trap's trigger square starts at x 586 and the look-ahead step is 12 px, so a walk right enters it.
  const trap = (over: Partial<TrapView> = {}): TrapView => ({ kind: TrapKind.fireBomb, x: 610, y: 300, own: false, armIn: 50, left: 100, ...over });
  const call = (cmd: Command, arcade: Partial<ArcadeView> = {}, level: typeof AI_EASY | typeof AI_NORMAL | typeof AI_HARD = AI_NORMAL, tick = 0, traps: readonly TrapView[] = [trap()]): Command =>
    avoidTraps(level, freshMem(), view(fighter(500, 300), FAR_FOE, { traps, ...arcade }, tick), { ...FREE, traps, ...arcade }, cmd);
  const FAR_FOE = fighter(1500, 300);

  it('dashes across a foe fire bomb that arms after the dash, keeping the move but not other bits', () => {
    expect(ARCADE_AI_TRAP_DASH_TICKS).toBe(12);
    expect(call(Cmd.right)).toBe(Cmd.dash | Cmd.right);
    expect(call(Cmd.right | Cmd.primary)).toBe(Cmd.dash | Cmd.right);
    expect(call(Cmd.right, {}, AI_HARD)).toBe(Cmd.dash | Cmd.right);
    expect(call(Cmd.right, {}, AI_NORMAL, 0, [trap({ kind: TrapKind.spike })])).toBe(Cmd.dash | Cmd.right);
  });

  it('nudges round the trap instead when the dash is unavailable, the trap is a puddle, or it arms too soon', () => {
    expect(call(Cmd.right, { dashIn: 5 })).toBe(Cmd.down);
    expect(call(Cmd.right, { selfStun: 2 })).toBe(Cmd.down);
    expect(call(Cmd.right, {}, AI_NORMAL, 0, [trap({ kind: TrapKind.puddle })])).toBe(Cmd.down);
    expect(call(Cmd.right, {}, AI_NORMAL, 0, [trap({ armIn: ARCADE_AI_TRAP_DASH_TICKS })])).toBe(Cmd.down);
    expect(call(Cmd.right, {}, AI_NORMAL, 0, [trap({ armIn: ARCADE_AI_TRAP_DASH_TICKS + 1 })])).toBe(Cmd.dash | Cmd.right);
    expect(call(Cmd.right | Cmd.primary, { dashIn: 5 })).toBe(Cmd.down | Cmd.primary);
  });

  it('Easy never dashes, and nudges only in the first half of every 256 ticks', () => {
    expect(call(Cmd.right, {}, AI_EASY, 0)).toBe(Cmd.down);
    expect(call(Cmd.right, {}, AI_EASY, ARCADE_AI_EASY_TRAP_BLIND - 1)).toBe(Cmd.down);
    expect(call(Cmd.right, {}, AI_EASY, ARCADE_AI_EASY_TRAP_BLIND)).toBe(Cmd.right);
    expect(call(Cmd.right, {}, AI_EASY, 256)).toBe(Cmd.down);
    expect(call(Cmd.right, {}, AI_NORMAL, ARCADE_AI_EASY_TRAP_BLIND)).toBe(Cmd.dash | Cmd.right); // Normal has no blind half
  });

  it('walks on in a stale fight', () => {
    expect(call(Cmd.right, {}, AI_NORMAL, ARCADE_AI_STALE_TICKS - 1)).toBe(Cmd.dash | Cmd.right);
    expect(call(Cmd.right, {}, AI_NORMAL, ARCADE_AI_STALE_TICKS)).toBe(Cmd.right);
  });

  it('leaves guard, dash, super and charge commands alone', () => {
    for (const bit of [Cmd.guard, Cmd.dash, Cmd.super, Cmd.charge]) expect(call(bit | Cmd.right | Cmd.primary)).toBe(bit | Cmd.right | Cmd.primary);
  });

  it('does nothing without traps, with an own trap, with no step, or with a step that stays clear', () => {
    expect(call(Cmd.right, {}, AI_NORMAL, 0, [])).toBe(Cmd.right);
    expect(call(Cmd.right, {}, AI_NORMAL, 0, [trap({ own: true })])).toBe(Cmd.right);
    expect(call(Cmd.primary)).toBe(Cmd.primary);
    expect(call(Cmd.left)).toBe(Cmd.left);
    expect(call(Cmd.up)).toBe(Cmd.up);
  });

  it('returns cmd when the hero is missing', () => {
    expect(avoidTraps(AI_NORMAL, freshMem(), view(undefined, FAR_FOE, { traps: [trap()] }), { ...FREE, traps: [trap()] }, Cmd.right)).toBe(Cmd.right);
  });

  it('leaves a hero already standing in the trigger square to walk out', () => {
    expect(call(Cmd.right, {}, AI_NORMAL, 0, [trap({ x: 560 })])).toBe(Cmd.right);
  });
});

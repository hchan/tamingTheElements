import { afterEach, describe, expect, it } from 'vitest';
import { arcadePlayfield, RoundPhase } from '../../data/arcade';
import { MAGIC_ENABLED } from '../../data/arcade-magic';
import { getCharacter } from '../../data/characters';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { roundPhase } from '../../sim/clock';
import { Cmd } from '../../sim/commands';
import { SimEventKind } from '../../sim/events';
import { createMatch } from '../../sim/match';
import { step } from '../../sim/step';
import { SIM_VERSION } from '../../version';
import { collectCommands } from '../agent';
import type { SharperFixes } from './arcade-sharper';
import { buffWalk, overrideStandStillFixes, reachHold, rockSideFits, snagApart, STAND_STILL_DEFAULTS, standStillFixes, type StandStillFixes, withBuffWalk } from './arcade-stand-still';
import { ScriptedAI, scriptedProfileFor } from './index';

// Idea computer-opponent-stands-still-1227: the four rules, live since SIM_VERSION 185. Each measured case shows its fault with every
// rule off (as before) and none with the named rule on.
const MOVE = Cmd.up | Cmd.down | Cmd.left | Cmd.right;
const BOX = 24;
const OFF: StandStillFixes = { buffWalk: false, wallReach: false, snagRoom: false, rockRoom: false };
/** The five rules of computer-uses-every-move-1228 (live since SIM_VERSION 189) stay off here: they cure or move some of these faults themselves, so only the named rule is measured. */
const NO_SHARPER: SharperFixes = { clinchStrike: false, firstMove: false, strikeReach: false, shotReach: false, lineStep: false };
const PF = arcadePlayfield();
const box = (x: number, y: number, w = 80, h = 80): { x: number; y: number; w: number; h: number } => ({ x, y, w, h });

interface Fight {
  readonly hero: string;
  readonly foe: string;
  readonly level: 0 | 1 | 2;
  readonly seed: number;
  /** Set the foe in the top left corner of the field. */
  readonly corner?: boolean;
  /** The foe is a ScriptedAI too, instead of a player who sends nothing. */
  readonly foePlays?: boolean;
  readonly ticks: number;
}

/** One 1v1 of `hero` (side 1) with `fixes`: hits landed, attack presses, and the longest runs of standing idle and of walk presses that stay within BOX px without a hit. */
function fight(f: Fight, fixes: Partial<StandStillFixes>): { hits: number; presses: number; idle: number; push: number } {
  const foe = characterId(f.foe);
  const hero = characterId(f.hero);
  const w = createMatch({
    simVersion: SIM_VERSION, seed: f.seed, chapter: 1, difficulty: 1,
    flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic: MAGIC_ENABLED, withOverTime: true, withWeather: true },
    p1: [{ character: foe, xp: 0 }], p2: [{ character: hero, xp: 0 }],
  });
  const s = w.state;
  if (f.corner === true) {
    s.x[0] = PF.x; s.px[0] = PF.x; s.y[0] = PF.y; s.py[0] = PF.y;
  }
  const all = { ...OFF, ...fixes };
  const agent = (me: typeof hero, other: typeof hero): ScriptedAI => new ScriptedAI(scriptedProfileFor(getCharacter(me), getCharacter(other)), { id: 'arcade-ai', level: f.level, fixes: all, sharper: NO_SHARPER });
  const agents = [f.foePlays === true ? agent(foe, hero) : undefined, agent(hero, foe)] as const;
  const out = { hits: 0, presses: 0, idle: 0, push: 0 };
  let idle = 0;
  let push = 0;
  let ax = 0;
  let ay = 0;
  for (let t = 0; t < f.ticks; t++) {
    const fighting = roundPhase(s) === RoundPhase.fight;
    const cmds = collectCommands(w, [agents[0], agents[1]]);
    const landed = step(w, cmds).filter((e) => e.kind === SimEventKind.damage && (e as unknown as { attacker: number }).attacker === 1).length;
    out.hits += landed;
    if ((cmds[1] & (Cmd.primary | Cmd.secondary)) !== 0) out.presses++;
    const x = s.x[1] ?? 0;
    const y = s.y[1] ?? 0;
    if (!fighting || landed > 0 || Math.abs(x - ax) > BOX || Math.abs(y - ay) > BOX) {
      idle = 0;
      push = 0;
      ax = x;
      ay = y;
    } else if ((cmds[1] & MOVE) !== 0) out.push = Math.max(out.push, ++push);
    else if (cmds[1] === 0) out.idle = Math.max(out.idle, ++idle);
  }
  return out;
}

afterEach(() => { overrideStandStillFixes(); });

describe('the switches', () => {
  it('ship on, and the override changes only what it names, until it is cleared', () => {
    expect(STAND_STILL_DEFAULTS).toEqual({ buffWalk: true, wallReach: true, snagRoom: true, rockRoom: true });
    expect(standStillFixes()).toBe(STAND_STILL_DEFAULTS);
    overrideStandStillFixes({ wallReach: false });
    expect(standStillFixes()).toEqual({ ...STAND_STILL_DEFAULTS, wallReach: false });
    overrideStandStillFixes();
    expect(standStillFixes()).toEqual(STAND_STILL_DEFAULTS);
  });
});

describe('buffWalk', () => {
  it('Echo lands more hits on a standing player', () => {
    const c: Fight = { hero: 'echo', foe: 'fiara', level: 2, seed: 2, ticks: 2500 };
    const off = fight(c, {});
    const on = fight(c, { buffWalk: true });
    expect(on.hits).toBeGreaterThan(off.hits);
  });

  it.each([
    { hero: 'ishimi', foe: 'fiara', level: 0, seed: 4, ticks: 2500 },
    { hero: 'morblass', foe: 'fiara', level: 0, seed: 4, ticks: 2500 },
    { hero: 'pax', foe: 'echo', level: 2, seed: 4, ticks: 2500 },
  ] as const)('$hero against a standing $foe', (c) => {
    const off = fight(c, {});
    const on = fight(c, { buffWalk: true });
    expect(off.hits).toBeLessThan(5);
    expect(on.hits).toBeGreaterThan(2 * off.hits + 2);
  });

  it('walks a strike in to its press range, a shot onto the row and in from far, and nobody else', () => {
    expect(buffWalk('echo', box(800, 300), box(200, 300))).toBe(Cmd.left);
    expect(buffWalk('echo', box(280, 300), box(200, 300))).toBe(0);
    expect(buffWalk('ishimi', box(300, 300), box(600, 500))).toBe(Cmd.down);
    expect(buffWalk('ishimi', box(300, 300), box(1200, 300))).toBe(Cmd.right);
    expect(buffWalk('ishimi', box(300, 300), box(600, 300))).toBe(0);
    expect(buffWalk('cyclonius', box(800, 300), box(200, 500))).toBe(0);
    expect(buffWalk(undefined, box(800, 300), box(200, 500))).toBe(0);
  });

  it('leaves a base command that walks or presses alone', () => {
    expect(withBuffWalk('echo', box(800, 300), box(200, 300), 0)).toBe(Cmd.left);
    for (const base of [Cmd.up, Cmd.primary, Cmd.secondary]) expect(withBuffWalk('echo', box(800, 300), box(200, 300), base)).toBe(base);
  });
});

describe('wallReach', () => {
  it.each([
    { hero: 'ouroth', foe: 'zephra', level: 2, seed: 1, corner: true, ticks: 2000 },
    { hero: 'brazgor', foe: 'quarrak', level: 2, seed: 1, corner: true, ticks: 2000 },
    { hero: 'nykra', foe: 'fiara', level: 2, seed: 2, corner: true, ticks: 2000 },
  ] as const)('Hard $hero strikes a cornered $foe instead of pressing into the wall', (c) => {
    const off = fight(c, {});
    const on = fight(c, { wallReach: true });
    expect(off.push).toBeGreaterThan(400);
    expect(off.hits).toBeLessThan(5);
    expect(on.push).toBeLessThan(200);
    expect(on.hits).toBeGreaterThan(10);
  });

  it('strikes in reach, holds while it cools, walks on out of reach', () => {
    const foe = box(0, 300);
    const go = (x: number, held: number, ready: boolean): number => reachHold('brazgor', box(x, 300), foe, Cmd.left, held, PF, (k) => ready && k === 0);
    expect(go(100, Cmd.right, true)).toBe(Cmd.left | Cmd.primary);
    expect(go(100, Cmd.right, false)).toBe(Cmd.right);
    expect(go(145, Cmd.right, false)).toBe(0); // 8 px more is out of the 70 px strike
    expect(go(160, 0, true)).toBe(Cmd.left);
    expect(reachHold('brazgor', box(400, 300), box(300, 300), Cmd.left, Cmd.right, PF, () => true)).toBe(Cmd.right); // foe not at a wall
    expect(reachHold('brazgor', box(PF.x + PF.w - 180, 300), box(PF.x + PF.w - 80, 300), Cmd.right, 0, PF, () => true)).toBe(Cmd.right | Cmd.primary);
  });

  it('drops a step into a wall', () => {
    const top = PF.y;
    expect(reachHold('brazgor', box(100, top), box(0, top), Cmd.left | Cmd.up, Cmd.up, PF, () => false)).toBe(0);
  });
});

describe('snagRoom', () => {
  it('Treenoc no longer steps into the side wall before a Snag', () => {
    const c: Fight = { hero: 'treenoc', foe: 'nykra', level: 0, seed: 1, foePlays: true, ticks: 3000 };
    expect(fight(c, {}).push).toBeGreaterThan(150);
    expect(fight(c, { snagRoom: true }).push).toBeLessThan(100);
  });

  it('keeps the asked side with room, else takes the shortest way out that fits', () => {
    expect(snagApart(box(500, 300), box(520, 300), Cmd.left, PF)).toBe(Cmd.left);
    expect(snagApart(box(0, 300), box(10, 330), Cmd.left, PF)).toBe(Cmd.up);
    expect(snagApart(box(0, PF.y), box(10, PF.y), Cmd.left, PF)).toBe(Cmd.down);
  });
});

describe('rockRoom', () => {
  it('Hyalia behind a rock she cannot pass shoots on instead of pacing', () => {
    const c: Fight = { hero: 'hyalia', foe: 'fiara', level: 1, seed: 1, ticks: 2500 };
    const off = fight(c, {});
    const on = fight(c, { rockRoom: true });
    expect(off.hits).toBe(0);
    expect(on.hits).toBeGreaterThan(0);
    expect(on.presses).toBeGreaterThan(5 * off.presses);
  });

  it('a side fits when the hero and the spare go between the rock and the wall', () => {
    const rock = box(890, PF.y + 150, 140, 140);
    expect(rockSideFits(box(600, 300, 100, 160), rock, Cmd.up, PF, 4)).toBe(false);
    expect(rockSideFits(box(600, 300, 100, 140), rock, Cmd.up, PF, 4)).toBe(true);
    expect(rockSideFits(box(600, 300, 100, 160), rock, Cmd.left, PF, 4)).toBe(true);
  });
});

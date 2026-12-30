import { describe, expect, it, vi } from 'vitest';
import { TrapKind } from '../../data/arcade';
import { getCharacter } from '../../data/characters';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { Cmd, type Command } from '../../sim/commands';
import { createMatch, type MatchSetup } from '../../sim/match';
import { step } from '../../sim/step';
import { ARCADE_WORLD_BASE, TRAP_STRIDE, TRAP_TABLE, TRAP_WORLD_MAX, TrapF } from '../../sim/state';
import { createObservationView, type ArcadeView, type FighterView, type ObservationView, type TrapView } from '../agent';
import { ArcadeTactics } from './arcade';
import { AI_HARD, ZONER } from './arcade-ai';
import { ScriptedAI, scriptedProfileFor } from './index';

// Ember Flutter pinned off: the pinned command-stream digest is the withSummons-off stream without the Ember Flutter (live since SIM_VERSION 156).
vi.mock('../../data/arcade-traps', (orig) => orig<typeof import('../../data/arcade-traps')>().then((m) => ({ ...m, EMBER_FLUTTER_ENABLED: false })));

// The numbers here are about their own rule, not the hour: day phase damage (tested in luminance-*.test.ts) is off.
vi.mock('../../sim/systems/arcade/luminance', (orig) => orig<typeof import('../../sim/systems/arcade/luminance')>().then((m) => ({ ...m, LUMINANCE_SIM_ON: false })));

/** Ember Moth AI use (dark, withSummons): the fire hero plants it like a trap, and never a second while its own one lives. */

const TICKS = 3000;

function setup(summons: boolean): MatchSetup {
  return {
    simVersion: 1, seed: 21, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withSummons: summons }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('fiara'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
}

function mothsLive(world: ReturnType<typeof createMatch>, team: number): number {
  let n = 0;
  for (let i = 0; i < TRAP_WORLD_MAX; i++) {
    const b = ARCADE_WORLD_BASE + TRAP_TABLE + i * TRAP_STRIDE;
    if (world.state.arcade[b + TrapF.kind] === TrapKind.moth && world.state.arcade[b + TrapF.team] === team) n++;
  }
  return n;
}

interface Run { readonly cmds: Command[]; readonly firstMothTick: number; readonly maxMoths: number }

function play(summons: boolean): Run {
  const world = createMatch(setup(summons));
  const fiara = getCharacter(characterId('fiara'));
  const pax = getCharacter(characterId('pax'));
  const [aiA, aiB] = [
    new ScriptedAI(scriptedProfileFor(fiara, pax), { id: 'a', level: AI_HARD, personality: ZONER }),
    new ScriptedAI(scriptedProfileFor(pax, fiara), { id: 'b', level: AI_HARD, personality: ZONER }),
  ];
  const cmds: Command[] = [];
  let firstMothTick = -1;
  let maxMoths = 0;
  for (let i = 0; i < TICKS; i++) {
    const a = aiA.observe(createObservationView(world, 0));
    const b = aiB.observe(createObservationView(world, 1));
    cmds.push(a, b);
    step(world, [a, b]);
    const n = mothsLive(world, 0);
    maxMoths = Math.max(maxMoths, n);
    if (n > 0 && firstMothTick < 0) firstMothTick = i;
  }
  return { cmds, firstMothTick, maxMoths };
}

/** FNV-1a of the command stream. */
function digest(cmds: readonly Command[]): number {
  let h = 0x811c9dc5;
  for (const c of cmds) h = Math.imul(h ^ c, 0x01000193) >>> 0;
  return h;
}

const fighter = (x: number): FighterView => ({ id: 0, x, y: 300, w: 80, h: 80, hp: 100, maxHp: 100, flags: 1, alive: true });
const FREE: ArcadeView = {
  meter: 0, oppMeter: 0, selfStun: 0, oppStun: 0, freeze: 0, combo: 0, oppCombo: 0, superActive: false, superId: 0, prevCmd: 0,
  primaryAge: -1, secondaryAge: -1, phase: 1, shots: [], dashIn: 0, weatherIn: 0, chargeIn: -1, weatherCharge: 0, tagIn: 0,
  partnerPm: -1, partner2Pm: -1, rocks: [], snagSlot: -1, oppGuarding: false, oppRooted: 0, oppRootImmune: 0,
  traps: [], trapIn: 0, trapCount: 0, fireShot: false, elemKind: 0, elemIn: -1, cleanseIn: 1, selfRooted: 0, selfSlowed: false, oppSuperActive: false, hazard: undefined,
};
const own = (kind: number): TrapView => ({ kind, x: 100, y: 700, own: true, armIn: 0, left: 100 });

/** Walks a foe in from 400 px to 100 px by 4 px per tick; true when any tick of it presses the trap command. */
function plantsWhileApproaching(traps: readonly TrapView[]): boolean {
  const t = new ArcadeTactics(AI_HARD, ZONER);
  for (let d = 400, tick = 0; d >= 100; d -= 4, tick++) {
    const v: ObservationView = {
      side: 0, tick, self: fighter(200), opponent: fighter(200 + d), cooldowns: [0, 0, 0, 0], matchSeed: 0,
      arcade: { ...FREE, traps, trapCount: traps.length },
    };
    if ((t.apply(v, Cmd.right) & Cmd.trap) !== 0) return true;
  }
  return false;
}

describe('Ember Moth AI use (dark, withSummons)', () => {
  it('with the flag on a fire hero plants the moth within a few seconds of a mid-range foe', () => {
    const r = play(true);
    expect(r.firstMothTick).toBeGreaterThanOrEqual(0);
    expect(r.firstMothTick).toBeLessThan(TICKS);
  });
  it('plants a trap at mid range when no moth of its own lives, and none while one does', () => {
    expect(plantsWhileApproaching([])).toBe(true);
    expect(plantsWhileApproaching([own(TrapKind.moth)])).toBe(false);
    expect(plantsWhileApproaching([own(TrapKind.spike)])).toBe(true);
  });
  it('never has two of its own moths live', () => {
    expect(play(true).maxMoths).toBeLessThanOrEqual(1);
  });
  it('with the flag off plants no moth and the command stream is the pre-change one', () => {
    const r = play(false);
    expect(r.maxMoths).toBe(0);
    expect(digest(r.cmds)).toBe(1273955896); // re-pinned at 194: presses that cannot hit are dropped before the buff walk, and a ranged hero in line fires (computer-opponents-stand-still); at 193: a Hard ranged hero is not held to its old step (hard-weaker-than-normal-1229), 874609317 still so with it held; a run goes round earth-stage rocks (run-stops-at-earth-rocks-1229), 2795881580 still so with no rock planning; at 192: Run boost and stun break live (run-boost-and-stun-break-1227, SIM_VERSION 192), 3029828988 still so with both Run flags off; at 191 (effects-add-up-and-partners-aim-1228); 2574624719 at 189, 4157519175 at 185
  });
});

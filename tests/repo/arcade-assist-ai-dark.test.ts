import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { collectCommands } from '@core/agents/agent';
import { characterId } from '@core/data/ids';
import { DEFAULT_SIM_FLAGS } from '@core/flags';
import { Cmd } from '@core/sim/commands';
import { SimEventKind } from '@core/sim/events';
import { createMatch, type MatchSetup } from '@core/sim/match';
import { flagBit } from '@core/flags';
import { hash } from '@core/sim/hash';
import { World as W, type SimState } from '@core/sim/state';
import { step } from '@core/sim/step';
import { SIM_VERSION } from '@core/version';
import { buildOutputs } from '../../tools/gen/record-golden';
import { makeAgent } from '../../tools/sim/run-match';

// The knob ships true (live since SIM_VERSION 183); the knob-off identity is covered by a getter mock (as
// arcade-hyper-chain.test.ts). The file keeps its S12 name because done ideas cite it.
const knob = vi.hoisted(() => ({ forceOff: false }));
vi.mock('@core/agents/scripted-ai/arcade-assist-call', async (orig) => {
  const m = await orig<typeof import('@core/agents/scripted-ai/arcade-assist-call')>();
  return { ...m, get ARCADE_AI_ASSIST_ON() { return knob.forceOff ? false : m.ARCADE_AI_ASSIST_ON; } };
});

const TICKS = 3000;
const EASY = 1;
const NORMAL = 3;
const HARD = 4;

function setup(yAssist: boolean): MatchSetup {
  return {
    simVersion: SIM_VERSION,
    seed: 0x24b1,
    flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withOverTime: true, withWeather: true, yAssist },
    chapter: 1,
    difficulty: 1,
    p1: [{ character: characterId('kindrel'), xp: 1 }, { character: characterId('quarrak'), xp: 1 }],
    p2: [{ character: characterId('nykra'), xp: 1 }, { character: characterId('hyalia'), xp: 1 }],
  };
}

/** Full 32-bit command streams (both sides) and the count of assistCalled events of one 2v2 match. */
function run(yAssist: boolean, aiLevel: number): { cmds: number[]; calls: number } {
  const world = createMatch(setup(yAssist));
  const agents = [makeAgent('scripted', 'kindrel', 'nykra', aiLevel), makeAgent('scripted', 'nykra', 'kindrel', aiLevel)] as const;
  const cmds: number[] = [];
  let calls = 0;
  for (let t = 0; t < TICKS; t++) {
    const c = collectCommands(world, agents);
    cmds.push(...c);
    calls += step(world, c).filter((e) => e.kind === SimEventKind.assistCalled).length;
  }
  return { cmds, calls };
}

const SEEDS = [0x24b1, 1, 2, 3, 0xbeef, 0x1234, 0x7777, 0xc0de, 0x51ed];
const HASH_TICKS = 1500;
const HASH_EVERY = 50;
const NO_ASSIST = new Int32Array(0);

/**
 * Hash of every state array except the assist block (only allocated with yAssist on) and with the yAssist flag bit
 * cleared in the world flags word (the flag itself is the one intended difference); all else must match.
 */
function hashIgnoringKnob(s: SimState): number {
  const world = s.world.slice();
  world[W.flags] = (world[W.flags] as number) & ~flagBit('yAssist');
  return hash({ ...s, assist: NO_ASSIST, world });
}

/** Full-state hashes every HASH_EVERY ticks of a 1v1 (team 1) or 2v2 (team 2) match. */
function hashes(yAssist: boolean, seed: number, team: number, aiLevel: number): number[] {
  const s = setup(yAssist);
  const p1 = s.p1.slice(0, team);
  const p2 = s.p2.slice(0, team);
  const world = createMatch({ ...s, seed, p1, p2 });
  const agents = [makeAgent('scripted', 'kindrel', 'nykra', aiLevel), makeAgent('scripted', 'nykra', 'kindrel', aiLevel)] as const;
  const out: number[] = [];
  for (let t = 1; t <= HASH_TICKS; t++) {
    step(world, collectCommands(world, agents));
    if (t % HASH_EVERY === 0) out.push(hashIgnoringKnob(world.state));
  }
  return out;
}

beforeEach(() => { knob.forceOff = false; });

describe('assist AI rules (S12, live)', () => {
  it('knob as shipped: Normal and Hard call assists in a full 2v2 yAssist match, Easy never', () => {
    expect(run(true, EASY).calls).toBe(0);
    expect(run(true, NORMAL).calls).toBeGreaterThan(0);
    expect(run(true, HARD).calls).toBeGreaterThan(0);
  }, 240_000);

  it('knob off: no command carries bit 17 and the streams equal the yAssist-off run', () => {
    knob.forceOff = true;
    for (const lvl of [NORMAL, HARD]) {
      const on = run(true, lvl);
      expect(on.cmds.some((c) => (c & Cmd.assist) !== 0)).toBe(false);
      expect(on.calls).toBe(0);
      expect(on.cmds).toEqual(run(false, lvl).cmds);
    }
  }, 240_000);

  it(`knob off: full-state hash every ${String(HASH_EVERY)} ticks equals the yAssist-off run on ${String(SEEDS.length)} seeds, 1v1 and 2v2`, () => {
    knob.forceOff = true;
    for (const seed of SEEDS) {
      for (const team of [1, 2]) {
        const lvl = seed % 2 === 0 ? NORMAL : HARD;
        const on = hashes(true, seed, team, lvl);
        expect(on.length).toBe(HASH_TICKS / HASH_EVERY);
        expect(on, `seed ${String(seed)} ${String(team)}v${String(team)}`).toEqual(hashes(false, seed, team, lvl));
      }
    }
  }, 240_000);

  it('the committed Classic and Arcade goldens re-record byte for byte', () => {
    for (const ruleset of ['classic', 'arcade'] as const) {
      for (const out of buildOutputs(ruleset)) expect(out.text, out.url.pathname).toBe(readFileSync(out.url, 'utf8'));
    }
  }, 240_000);
});

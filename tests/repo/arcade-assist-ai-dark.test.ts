import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { collectCommands } from '@core/agents/agent';
import { characterId } from '@core/data/ids';
import { DEFAULT_SIM_FLAGS } from '@core/flags';
import { Cmd } from '@core/sim/commands';
import { SimEventKind } from '@core/sim/events';
import { createMatch, type MatchSetup } from '@core/sim/match';
import { step } from '@core/sim/step';
import { SIM_VERSION } from '@core/version';
import { buildOutputs } from '../../tools/gen/record-golden';
import { makeAgent } from '../../tools/sim/run-match';

// The knob ships false; the knob-on case is covered by a getter mock (as arcade-hyper-chain.test.ts).
const knob = vi.hoisted(() => ({ on: false }));
vi.mock('@core/agents/scripted-ai/arcade-assist-call', async (orig) => {
  const m = await orig<typeof import('@core/agents/scripted-ai/arcade-assist-call')>();
  return { ...m, get ARCADE_AI_ASSIST_ON() { return knob.on; } };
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

beforeEach(() => { knob.on = false; });

describe('assist AI rules (S12, dark)', () => {
  it('knob on: Normal and Hard call assists in a full 2v2 yAssist match, Easy never', () => {
    knob.on = true;
    expect(run(true, EASY).calls).toBe(0);
    expect(run(true, NORMAL).calls).toBeGreaterThan(0);
    expect(run(true, HARD).calls).toBeGreaterThan(0);
  }, 180_000);

  it('knob as shipped: no command carries bit 17 and the streams equal the yAssist-off run', () => {
    for (const lvl of [NORMAL, HARD]) {
      const on = run(true, lvl);
      expect(on.cmds.some((c) => (c & Cmd.assist) !== 0)).toBe(false);
      expect(on.calls).toBe(0);
      expect(on.cmds).toEqual(run(false, lvl).cmds);
    }
  }, 180_000);

  it('the committed Classic and Arcade goldens re-record byte for byte', () => {
    for (const ruleset of ['classic', 'arcade'] as const) {
      for (const out of buildOutputs(ruleset)) expect(out.text, out.url.pathname).toBe(readFileSync(out.url, 'utf8'));
    }
  }, 180_000);
});

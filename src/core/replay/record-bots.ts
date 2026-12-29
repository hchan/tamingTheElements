import { RandomBot } from '../agents/random-bot';
import { collectCommands } from '../agents/agent';
import { characterId } from '../data/ids';
import { decodeFlags, type SimFlags } from '../flags';
import { createMatch, type MatchSetup } from '../sim/match';
import { step } from '../sim/step';
import { SIM_VERSION } from '../version';
import type { ReplayFile } from './format';
import { ReplayRecorder } from './recorder';

/**
 * Classic goldens record with every flag off. The default Run flags (SIM_VERSION 192) do nothing in Classic, but their bits are hashed, and
 * tests/repo/classic-hash-pins.test.ts pins the Classic hashes by value.
 */
export const CLASSIC_GOLDEN_FLAGS: SimFlags = decodeFlags('');

/** Fixed setup of the golden bot-vs-bot replay in tests/fixtures/replays. */
export const GOLDEN_SETUP: MatchSetup = {
  simVersion: SIM_VERSION,
  seed: 0x5eed,
  flags: CLASSIC_GOLDEN_FLAGS,
  chapter: 1,
  difficulty: 1,
  p1: [{ character: characterId('lavax'), xp: 20 }],
  p2: [{ character: characterId('pax'), xp: 20 }],
};

/** Runs two seeded random bots for `ticks` ticks and records the match. */
export function recordBotMatch(setup: MatchSetup, ticks: number): ReplayFile {
  const world = createMatch(setup);
  const rec = new ReplayRecorder(setup);
  const bots = [new RandomBot('random0'), new RandomBot('random1')] as const;
  for (let t = 0; t < ticks; t++) {
    const cmds = collectCommands(world, bots);
    rec.record(world, cmds);
    step(world, cmds);
  }
  return rec.finish(world);
}

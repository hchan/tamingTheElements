// Regenerates the golden replay fixtures. Run (`pnpm golden:record`) ONLY when a simulation change is intended,
// review the diff of tests/fixtures/replays/, and say why in the commit message.
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { collectCommands } from '../../src/core/agents/agent';
import { characterId } from '../../src/core/data/ids';
import { DEFAULT_SIM_FLAGS, assertNoTesterFlags } from '../../src/core/flags';
import { serializeReplay } from '../../src/core/replay/format';
import { ReplayRecorder } from '../../src/core/replay/recorder';
import { GOLDEN_SETUP, recordBotMatch } from '../../src/core/replay/record-bots';
import { createMatch, type MatchSetup } from '../../src/core/sim/match';
import { step } from '../../src/core/sim/step';
import { SIM_VERSION } from '../../src/core/version';
import { makeAgent } from '../sim/run-match';
import { arcadeScripts, recordArcadeScript } from './arcade-moves';

const TICKS = 1500;
const OUT = new URL('../../tests/fixtures/replays/random-vs-random.replay.json', import.meta.url);

/** Second golden: two-hero rosters, chapter 3, another seed and difficulty. */
const SETUP_2V2: MatchSetup = {
  simVersion: SIM_VERSION,
  seed: 0xbeef,
  flags: DEFAULT_SIM_FLAGS,
  chapter: 3,
  difficulty: 2,
  p1: [{ character: characterId('curomo'), xp: 30 }, { character: characterId('fiara'), xp: 10 }],
  p2: [{ character: characterId('pax'), xp: 30 }, { character: characterId('cyclonius'), xp: 10 }],
};
const OUT_2V2 = new URL('../../tests/fixtures/replays/random-2v2-ch3.replay.json', import.meta.url);

/** Arcade golden (FUN-DESIGN WP-arcade-tooling): 1v1, scripted AI on both sides so it contains hits, stun, knockback and combos. */
const SETUP_ARCADE: MatchSetup = {
  simVersion: SIM_VERSION,
  seed: 0xa4cade,
  flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withOverTime: true, withWeather: true },
  chapter: 1,
  difficulty: 1,
  p1: [{ character: characterId('lavax'), xp: 1 }],
  p2: [{ character: characterId('pax'), xp: 1 }],
};
const OUT_ARCADE = new URL('../../tests/fixtures/replays/arcade-1v1.replay.json', import.meta.url);

/** Roster-24 Batch 1 golden: a 2v2 of the four new heroes (Kindrel + Quarrak against Nykra + Hyalia), Arcade, scripted AI. */
const SETUP_ROSTER24: MatchSetup = {
  simVersion: SIM_VERSION,
  seed: 0x24b1,
  flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withOverTime: true, withWeather: true },
  chapter: 1,
  difficulty: 1,
  p1: [{ character: characterId('kindrel'), xp: 1 }, { character: characterId('quarrak'), xp: 1 }],
  p2: [{ character: characterId('nykra'), xp: 1 }, { character: characterId('hyalia'), xp: 1 }],
};
const OUT_ROSTER24 = new URL('../../tests/fixtures/replays/arcade-roster24-b1.replay.json', import.meta.url);

/** Roster-24 Batch 2 golden: a 2v2 of the four new heroes (Brazgor + Zephra against Glimmaw + Durrok), Arcade, scripted AI. */
const SETUP_ROSTER24_B2: MatchSetup = {
  simVersion: SIM_VERSION,
  seed: 0x24b2,
  flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withOverTime: true, withWeather: true },
  chapter: 1,
  difficulty: 1,
  p1: [{ character: characterId('brazgor'), xp: 1 }, { character: characterId('zephra'), xp: 1 }],
  p2: [{ character: characterId('glimmaw'), xp: 1 }, { character: characterId('durrok'), xp: 1 }],
};
const OUT_ROSTER24_B2 = new URL('../../tests/fixtures/replays/arcade-roster24-b2.replay.json', import.meta.url);

/** Roster-24 Batch 3 golden: a 2v2 of the four new heroes (Ouroth + Umbrel against Abyssor + Vortigal), Arcade, scripted AI. */
const SETUP_ROSTER24_B3: MatchSetup = {
  simVersion: SIM_VERSION,
  seed: 0x24b3,
  flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withOverTime: true, withWeather: true },
  chapter: 1,
  difficulty: 1,
  p1: [{ character: characterId('ouroth'), xp: 1 }, { character: characterId('umbrel'), xp: 1 }],
  p2: [{ character: characterId('abyssor'), xp: 1 }, { character: characterId('vortigal'), xp: 1 }],
};
const OUT_ROSTER24_B3 = new URL('../../tests/fixtures/replays/arcade-roster24-b3.replay.json', import.meta.url);

function recordScripted(setup: MatchSetup, ticks: number, raceA: string, raceB: string) {
  const world = createMatch(setup);
  const rec = new ReplayRecorder(setup);
  const agents = [makeAgent('scripted', raceA, raceB), makeAgent('scripted', raceB, raceA)] as const;
  for (let t = 0; t < ticks; t++) {
    const cmds = collectCommands(world, agents);
    rec.record(world, cmds);
    step(world, cmds);
  }
  return rec.finish(world);
}

const { values } = parseArgs({ options: { ruleset: { type: 'string' } } });
if (values.ruleset !== undefined && values.ruleset !== 'classic' && values.ruleset !== 'arcade') {
  throw new Error('--ruleset must be classic or arcade');
}
if (values.ruleset === 'arcade') {
  assertNoTesterFlags(SETUP_ARCADE.flags);
  writeFileSync(OUT_ARCADE, serializeReplay(recordScripted(SETUP_ARCADE, TICKS, 'lavax', 'pax')));
  console.log(`wrote ${OUT_ARCADE.pathname} (${TICKS} ticks)`);
  assertNoTesterFlags(SETUP_ROSTER24.flags);
  writeFileSync(OUT_ROSTER24, serializeReplay(recordScripted(SETUP_ROSTER24, 3000, 'kindrel', 'nykra')));
  console.log(`wrote ${OUT_ROSTER24.pathname} (3000 ticks)`);
  assertNoTesterFlags(SETUP_ROSTER24_B2.flags);
  writeFileSync(OUT_ROSTER24_B2, serializeReplay(recordScripted(SETUP_ROSTER24_B2, 3000, 'brazgor', 'glimmaw')));
  console.log(`wrote ${OUT_ROSTER24_B2.pathname} (3000 ticks)`);
  assertNoTesterFlags(SETUP_ROSTER24_B3.flags);
  writeFileSync(OUT_ROSTER24_B3, serializeReplay(recordScripted(SETUP_ROSTER24_B3, 3000, 'ouroth', 'abyssor')));
  console.log(`wrote ${OUT_ROSTER24_B3.pathname} (3000 ticks)`);
  // The scripted goldens (hand-authored inputs, see arcade-moves.ts) that reach every Arcade mechanic.
  for (const script of arcadeScripts()) {
    assertNoTesterFlags(script.setup.flags);
    const out = new URL(`../../tests/fixtures/replays/${script.file}.replay.json`, import.meta.url);
    writeFileSync(out, serializeReplay(recordArcadeScript(script)));
    console.log(`wrote ${out.pathname} (${String(script.inputs[0].length)} ticks)`);
  }
  process.exit(0);
}

assertNoTesterFlags(SETUP_2V2.flags);
assertNoTesterFlags(GOLDEN_SETUP.flags);
writeFileSync(OUT, serializeReplay(recordBotMatch(GOLDEN_SETUP, TICKS)));
console.log(`wrote ${OUT.pathname} (${TICKS} ticks)`);
writeFileSync(OUT_2V2, serializeReplay(recordBotMatch(SETUP_2V2, TICKS)));
console.log(`wrote ${OUT_2V2.pathname} (${TICKS} ticks)`);

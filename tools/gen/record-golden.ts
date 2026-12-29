// Regenerates the golden replay fixtures. Run (`pnpm golden:record`) ONLY when a simulation change is intended,
// review the diff of tests/fixtures/replays/, and say why in the commit message.
import * as nodeFs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { collectCommands } from '../../src/core/agents/agent';
import { MAGIC_ENABLED } from '../../src/core/data/arcade-magic';
import { characterId } from '../../src/core/data/ids';
import { DEFAULT_SIM_FLAGS, assertNoTesterFlags } from '../../src/core/flags';
import { serializeReplay } from '../../src/core/replay/format';
import { ReplayRecorder } from '../../src/core/replay/recorder';
import { CLASSIC_GOLDEN_FLAGS, GOLDEN_SETUP, recordBotMatch } from '../../src/core/replay/record-bots';
import { createMatch, type MatchSetup } from '../../src/core/sim/match';
import { step } from '../../src/core/sim/step';
import { SIM_VERSION } from '../../src/core/version';
import { type AtomicFs, writeAtomic } from '../assets/write-atomic';
import { makeAgent } from '../sim/run-match';
import { assistScript } from './arcade-assist';
import { magicScript } from './arcade-magic';
import { arcadeScripts, recordArcadeScript } from './arcade-moves';
import { rulesScripts } from './arcade-rules';

const TICKS = 1500;
const OUT = new URL('../../tests/fixtures/replays/random-vs-random.replay.json', import.meta.url);

/** Second golden: two-hero rosters, chapter 3, another seed and difficulty. */
const SETUP_2V2: MatchSetup = {
  simVersion: SIM_VERSION,
  seed: 0xbeef,
  flags: CLASSIC_GOLDEN_FLAGS,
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
  flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic: MAGIC_ENABLED, withOverTime: true, withWeather: true },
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
  flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic: MAGIC_ENABLED, withOverTime: true, withWeather: true, yAssist: true },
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
  flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic: MAGIC_ENABLED, withOverTime: true, withWeather: true, yAssist: true },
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
  flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic: MAGIC_ENABLED, withOverTime: true, withWeather: true, yAssist: true },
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

export interface GoldenOutput {
  readonly url: URL;
  readonly text: string;
  readonly ticks: number;
}

const USAGE = 'usage: pnpm golden:record [--ruleset classic|arcade] [--help]';

/** Records and serializes every golden of one ruleset in memory; nothing is written here. */
export function buildOutputs(ruleset: 'classic' | 'arcade'): GoldenOutput[] {
  const outs: GoldenOutput[] = [];
  if (ruleset === 'arcade') {
    const batches: [MatchSetup, URL, number, string, string][] = [
      [SETUP_ARCADE, OUT_ARCADE, TICKS, 'lavax', 'pax'],
      [SETUP_ROSTER24, OUT_ROSTER24, 3000, 'kindrel', 'nykra'],
      [SETUP_ROSTER24_B2, OUT_ROSTER24_B2, 3000, 'brazgor', 'glimmaw'],
      [SETUP_ROSTER24_B3, OUT_ROSTER24_B3, 3000, 'ouroth', 'abyssor'],
    ];
    for (const [setup, url, ticks, a, b] of batches) {
      assertNoTesterFlags(setup.flags);
      outs.push({ url, text: serializeReplay(recordScripted(setup, ticks, a, b)), ticks });
    }
    // The scripted goldens (hand-authored inputs, see arcade-moves.ts) that reach every Arcade mechanic.
    // arcade-magic (withMagic flag, archon-magic M9) is built by tools/gen/arcade-magic.ts, arcade-assist (flag yAssist)
    // by tools/gen/arcade-assist.ts. The three 2v2 goldens above set yAssist, as a team fight against the computer does.
    // arcade-rest-walls, arcade-top-wall and arcade-time-over (the SIM_VERSION 192 rules) are built by tools/gen/arcade-rules.ts.
    for (const script of [...arcadeScripts(), magicScript(), assistScript(), ...rulesScripts()]) {
      assertNoTesterFlags(script.setup.flags);
      const url = new URL(`../../tests/fixtures/replays/${script.file}.replay.json`, import.meta.url);
      outs.push({ url, text: serializeReplay(recordArcadeScript(script)), ticks: script.inputs[0].length });
    }
    return outs;
  }
  assertNoTesterFlags(SETUP_2V2.flags);
  assertNoTesterFlags(GOLDEN_SETUP.flags);
  outs.push({ url: OUT, text: serializeReplay(recordBotMatch(GOLDEN_SETUP, TICKS)), ticks: TICKS });
  outs.push({ url: OUT_2V2, text: serializeReplay(recordBotMatch(SETUP_2V2, TICKS)), ticks: TICKS });
  return outs;
}

/** The fs surface the recorder needs: writeAtomic's plus copyFileSync for the backups. */
export type GoldenFs = AtomicFs & Pick<typeof nodeFs, 'copyFileSync'>;

export interface GoldenDeps {
  readonly build?: (ruleset: 'classic' | 'arcade') => GoldenOutput[];
  readonly fs?: GoldenFs;
}

/** True when a thrown value is a missing-file error (a golden that does not exist yet has nothing to back up). */
function isEnoent(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { code?: unknown }).code === 'ENOENT';
}

/**
 * All-or-nothing write of the whole set. Every golden is first staged as `<path>.new` (itself written atomically), each original is
 * copied to `<path>.bak`, then each staged file is renamed over its target: one atomic replace, so a target path never goes missing.
 * On any failure the backups are renamed back in reverse order and every `.new`, `.new.tmp` and `.bak` file is removed (also on success).
 * Each target is restored on its own; if a rollback rename fails, the other targets are still restored, an error line lists each
 * failed `<path>.bak` to restore by hand (the set may be mixed), only those `.bak` files are kept and the original failure is rethrown.
 */
function commitAll(outs: readonly GoldenOutput[], fs: GoldenFs = nodeFs): void {
  const paths = outs.map((o) => fileURLToPath(o.url));
  const backed = new Set<string>(); // targets whose original sits in `<path>.bak`
  const swapped = new Set<string>(); // targets that now hold the new bytes
  const cleanup = (): void => {
    for (const p of paths) for (const x of [`${p}.new`, `${p}.new.tmp`, `${p}.bak`]) fs.rmSync(x, { force: true });
  };
  try {
    outs.forEach((o, i) => writeAtomic(`${paths[i]}.new`, o.text, fs));
    for (const p of paths) {
      try {
        fs.copyFileSync(p, `${p}.bak`);
        backed.add(p);
      } catch (e) {
        if (!isEnoent(e)) throw e;
      }
      fs.renameSync(`${p}.new`, p);
      swapped.add(p);
    }
  } catch (e) {
    // Reverse order; a swapped target with no backup was newly created, so removing it restores the original state.
    // Each target has its own try so one failed restore does not strand the rest.
    const failed: string[] = [];
    for (const p of [...paths].reverse()) {
      if (!swapped.has(p)) continue;
      try {
        if (backed.has(p)) fs.renameSync(`${p}.bak`, p);
        else fs.rmSync(p, { force: true });
      } catch {
        failed.push(`${p}.bak`);
      }
    }
    if (failed.length > 0) {
      console.error(`golden set may be mixed: rollback failed, restore by hand from: ${failed.join(', ')}`);
    }
    try {
      for (const p of paths) {
        for (const x of [`${p}.new`, `${p}.new.tmp`, `${p}.bak`]) if (!failed.includes(x)) fs.rmSync(x, { force: true });
      }
    } catch {
      // cleanup is best effort
    }
    throw e;
  }
  cleanup();
}

/** Exit codes: 0 done or --help, 2 bad arguments (nothing written), 1 a record or write failure. */
export function main(argv: readonly string[], deps: GoldenDeps = {}): number {
  let ruleset: 'classic' | 'arcade';
  try {
    const { values } = parseArgs({ args: [...argv], options: { ruleset: { type: 'string' }, help: { type: 'boolean' } } });
    if (values.help === true) {
      console.log(USAGE);
      return 0;
    }
    if (values.ruleset !== undefined && values.ruleset !== 'classic' && values.ruleset !== 'arcade') {
      throw new Error('--ruleset must be classic or arcade');
    }
    ruleset = values.ruleset ?? 'classic';
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    console.error(USAGE);
    return 2;
  }
  // Everything is recorded and serialized first, so a throw while recording touches no fixture.
  const outs = (deps.build ?? buildOutputs)(ruleset);
  commitAll(outs, deps.fs);
  for (const o of outs) console.log(`wrote ${o.url.pathname} (${String(o.ticks)} ticks)`);
  return 0;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}

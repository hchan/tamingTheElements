// Scripted input for the future S17a assist golden (FUN-DESIGN 2.31/2.32, idea assist-golden-script-1223): a 2v2 Arcade
// match with the flag yAssist on, hand-authored (no AI) with tools/gen/arcade-script.ts. NOT registered in
// record-golden.ts and no fixture is written: the assist ships dark (ASSIST_ENABLED=false) and the golden is recorded
// when the flag flips. `tests/repo/arcade-assist-script.test.ts` runs it headless and asserts the phases occur.
import { characterId } from '../../src/core/data/ids';
import { DEFAULT_SIM_FLAGS } from '../../src/core/flags';
import type { MatchSetup } from '../../src/core/sim/match';
import { SIM_VERSION } from '../../src/core/version';
import type { ArcadeScript } from './arcade-moves';
import { buildScript, Cmd, Track } from './arcade-script';

const ASSIST_FLAGS = { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, yAssist: true };
const { assist, swap1, secondary, left, up } = Cmd;

/** Ticks of the script (inside the first round). */
export const ASSIST_SCRIPT_TICKS = 1800;

/**
 * p1 (Kindrel, Quarrak on the bench) and p2 (Nykra, Hyalia on the bench) both play 2v2.
 * 1. p2 walks up to p1 and p1 calls an assist, then steps up out of the foe's strike line (the assistant stays put behind
 *    it): p2's close strike misses the caller and meets the assistant, which ends the assist (AssistEnd.hit).
 * 2. After the cooldown p1 calls again and lets it run out (entry, cast, stay, leave), pressing a tag inside the assist
 *    window (refused: SwapBlock.assisting); the tag after the window ends goes through.
 * 3. p1 calls a third assist while p2 shoots at it: the shot meets the caller first, so the assistant is NOT hit here.
 */
export function assistScript(): ArcadeScript {
  const setup: MatchSetup = {
    simVersion: SIM_VERSION, seed: 0x24b1, flags: ASSIST_FLAGS, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('kindrel'), xp: 1 }, { character: characterId('quarrak'), xp: 1 }],
    p2: [{ character: characterId('nykra'), xp: 1 }, { character: characterId('hyalia'), xp: 1 }],
  };
  const p1 = new Track();
  const p2 = new Track();
  p2.until(80).step('walk up to the caller', left, 60);
  p1.until(150).tap('assist 1 (hit)', assist);
  p1.until(154).step('step up out of the strike', up, 8);
  p2.until(158).tap('strike through the assistant', secondary);
  p1.until(800).tap('assist 2 (runs out)', assist);
  p1.until(806).tap('tag during the assist window', swap1);
  p1.until(1000).tap('tag after the window', swap1);
  p1.until(1500).tap('assist 3', assist);
  p2.until(1400).step('walk in', left, 45);
  p2.until(1501).tap('shot while the assist is out', secondary);
  return { file: 'arcade-assist', setup, inputs: buildScript(p1, p2, ASSIST_SCRIPT_TICKS) };
}

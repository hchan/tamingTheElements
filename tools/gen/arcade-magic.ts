// The scripted Arcade golden for the withMagic flag (docs/design/archon-magic.md slice M9): hand-authored inputs (no AI),
// built with tools/gen/arcade-script.ts like the goldens of arcade-moves.ts. p1 spends its pool on every spell kind and
// p2 never casts a spell, so p2's pool fills to the cap. `tests/repo/arcade-magic-golden.test.ts` replays the committed
// file and asserts from the event stream and the pool that each event still fires. `pnpm golden:record --ruleset arcade`
// writes it.
import { characterId } from '../../src/core/data/ids';
import { DEFAULT_SIM_FLAGS } from '../../src/core/flags';
import type { MatchSetup } from '../../src/core/sim/match';
import { SIM_VERSION } from '../../src/core/version';
import type { ArcadeScript } from './arcade-moves';
import { buildScript, Cmd, Track } from './arcade-script';

const MAGIC_FLAGS = { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic: true };
const { down, right, secondary, swap1, trap, elemental, cleanse } = Cmd;

/** Ticks of the script: the round timer (ROUND_TIMER_TICKS 4500 plus the intro) runs out, then round 2 starts. */
const TO_ROUND_2 = 4800;

/**
 * Magic (archon-magic.md): p1 is Curomo with Eternal Void on the bench, p2 is Fiara. A Fireball leaves Curomo with red
 * life and Void tags in. The pool (one orb at the start, 2 per tick) pays for Heal on the bench Curomo, then Remove on
 * Fiara's Fire Bomb. Curomo tags back in and presses Freeze on a pool short of two orbs (refused), casts it once the pool
 * allows, and Cleanses the bench Void. Fiara never casts a spell, so her pool regenerates to the cap. The round times
 * out and both pools reset for round 2.
 */
export function magicScript(): ArcadeScript {
  const setup: MatchSetup = {
    simVersion: SIM_VERSION, seed: 2, flags: MAGIC_FLAGS, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('curomo'), xp: 1 }, { character: characterId('eternal-void'), xp: 1 }],
    p2: [{ character: characterId('fiara'), xp: 1 }],
  };
  const p1 = new Track();
  const p2 = new Track();
  // Curomo walks in (Freeze and Remove need the foe within about 480 px); Fiara's Fireball hits it; Void tags in and Heals it.
  p1.until(80).step('walk in', right, 15);
  p2.until(100).tap('fireball', secondary);
  p1.until(230).tap('tag 1: void', swap1);
  p1.until(260).step('heal the bench (down + elemental)', down | elemental, 2);
  // Fiara plants a Fire Bomb; once the pool is back to one orb, Void Removes it.
  p2.until(540).tap('fire bomb', trap);
  p1.until(640).tap('remove (void)', elemental);
  // Curomo tags back in; Freeze on a pool under two orbs is refused (nothing spent), then it casts with the pool full enough.
  p1.until(700).tap('tag 1: curomo', swap1);
  p1.until(760).step('walk in (the entrance blast pushed Fiara back)', right, 30);
  p1.until(900).tap('freeze, short of magic (refused)', elemental);
  p1.until(1650).tap('freeze', elemental);
  p1.until(2150).step('cleanse the bench (down + cleanse)', down | cleanse, 2);
  return { file: 'arcade-magic', setup, inputs: buildScript(p1, p2, TO_ROUND_2) };
}

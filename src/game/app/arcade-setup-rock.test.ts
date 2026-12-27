import { describe, expect, it } from 'vitest';
import { Cmd, characterId, collectCommands, createMatch, step, type Agent } from '@core/index';
import type { ArcadePick } from './arcade-pick';
import { arcadeEnemy, arcadeSetup } from './arcade-setup';

// Idea team-ai-walks-into-rock-1227, measured case: Morblass with Curomo against a passive Sindarosa and Cyclonius, Easy,
// seed 1 (the earth stage). Morblass stood pressing "down" into a rock for 3510 ticks.
const TICKS = 4000;
const BOX = 24;
const MOVES = Cmd.up | Cmd.down | Cmd.left | Cmd.right;
/** Longest allowed run of movement presses that stay within BOX px: 3 s. */
const PUSH_LIMIT = 150;

const pick: ArcadePick = {
  player: characterId('sindarosa'), partner: characterId('cyclonius'),
  enemy: characterId('morblass'), enemyBench: [characterId('curomo')], level: 'easy',
};

/**
 * The most movement presses Morblass (entity 2, roster order) makes without leaving a BOX px square. Ticks with no movement
 * bit (an attack in between) do not end the run.
 */
function longestPush(ai: Agent): number {
  const world = createMatch(arcadeSetup(pick, 1));
  const s = world.state;
  let longest = 0;
  let run = 0;
  let ax = 0;
  let ay = 0;
  for (let t = 0; t < TICKS; t++) {
    const cmds = collectCommands(world, [undefined, ai]);
    step(world, cmds);
    const x = s.x[2] ?? 0;
    const y = s.y[2] ?? 0;
    if (Math.abs(x - ax) > BOX || Math.abs(y - ay) > BOX) {
      run = 0;
      ax = x;
      ay = y;
    } else if ((cmds[1] & MOVES) !== 0) {
      longest = Math.max(longest, ++run);
    }
  }
  return longest;
}

describe('team computer opponent on the earth stage', () => {
  it('never stands pressing into a rock (Morblass with Curomo, Easy, seed 1)', () => {
    expect(longestPush(arcadeEnemy(pick, arcadeSetup(pick, 1)))).toBeLessThan(PUSH_LIMIT);
  });
});

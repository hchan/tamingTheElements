import { describe, expect, it } from 'vitest';
import { getCharacter } from '../../data/characters';
import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { createMatch } from '../../sim/match';
import { step } from '../../sim/step';
import { collectCommands } from '../agent';
import { ScriptedAI, scriptedProfileFor } from './index';

// Moved from the tester-mode e2e ("God mode off: the scripted opponent must hurt an idle player over 3000 ticks"): the campaign
// enemy is a ScriptedAI (flow-helpers enemyAgent); the old RandomBot often never landed a hit. Side 0 sends no commands.
const TICKS = 3000;

function lowestPlayerHp(playerId: string, enemyId: string, seed: number): { start: number; min: number } {
  const world = createMatch({
    simVersion: 1,
    seed,
    flags: DEFAULT_SIM_FLAGS,
    chapter: 1,
    difficulty: 1,
    p1: [{ character: characterId(playerId), xp: 1 }],
    p2: [{ character: characterId(enemyId), xp: 1 }],
  });
  const ai = new ScriptedAI(scriptedProfileFor(getCharacter(characterId(enemyId)), getCharacter(characterId(playerId))), { id: 'campaign-ai', level: 1 });
  const start = world.state.hp[0] ?? 0;
  let min = start;
  for (let t = 0; t < TICKS; t++) {
    step(world, collectCommands(world, [undefined, ai]));
    min = Math.min(min, world.state.hp[0] ?? 0);
  }
  return { start, min };
}

describe('scripted opponent versus an idle player', () => {
  for (const [player, enemy] of [['fiara', 'sindarosa'], ['fiara', 'curomo']] as const) {
    it(`${enemy} hurts an idle ${player} within ${String(TICKS)} ticks, on every seed`, () => {
      for (const seed of [1, 2, 3, 4]) {
        const r = lowestPlayerHp(player, enemy, seed);
        expect(r.min, `${enemy} vs ${player} seed ${String(seed)}`).toBeLessThan(r.start);
      }
    });
  }

  // KNOWN-BUG:ai-buff-primary-immobile (docs/legacy/KNOWN-BUGS.md): Pax's primary is a buff, the legacy doMovement ignores it, so it never moves.
  it('pax (buff primary) never closes in, so an idle fiara keeps its hp (legacy, replicated)', () => {
    for (const seed of [1, 2, 3, 4]) {
      const r = lowestPlayerHp('fiara', 'pax', seed);
      expect(r.min, `pax vs fiara seed ${String(seed)}`).toBe(r.start);
    }
  });
  it.fails('pax hurts an idle fiara within 3000 ticks, on every seed', () => {
    for (const seed of [1, 2, 3, 4]) {
      const r = lowestPlayerHp('fiara', 'pax', seed);
      expect(r.min, `pax vs fiara seed ${String(seed)}`).toBeLessThan(r.start);
    }
  });
});

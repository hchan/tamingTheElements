import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ARCADE_AI_LEVELS, parsePick } from './arcade-pick';
import { arcadeEnemy } from './arcade-setup';

/** The level each computer hero's AI was built with. */
const built = vi.hoisted(() => ({ levels: [] as unknown[] }));

vi.mock('@core/lazy-index', async (original) => {
  const core = await original<typeof import('@core/lazy-index')>();
  class Watched extends core.ScriptedAI {
    constructor(...args: ConstructorParameters<typeof core.ScriptedAI>) {
      super(...args);
      built.levels.push(args[1]?.level);
    }
  }
  return { ...core, ScriptedAI: Watched };
});

describe('the chosen AI level', () => {
  beforeEach(() => {
    built.levels.length = 0;
  });

  it.each(ARCADE_AI_LEVELS.map((level, index) => [level, index] as const))('%s reaches every computer hero, partners too', (level, index) => {
    for (const size of ['1', '2', '3']) {
      built.levels.length = 0;
      arcadeEnemy(parsePick({ player: 'fiara', enemy: 'rokcore', level, size }));
      expect(built.levels).toEqual(Array.from({ length: Number(size) }, () => index));
    }
  });

  it('a damaged level value plays as Normal', () => {
    for (const level of ['', 'HARD', '2', 'insane']) {
      built.levels.length = 0;
      arcadeEnemy(parsePick({ player: 'fiara', enemy: 'rokcore', level }));
      expect(built.levels).toEqual([ARCADE_AI_LEVELS.indexOf('normal')]);
    }
  });
});

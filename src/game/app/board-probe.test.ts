import { describe, expect, it } from 'vitest';
import { newBoardRun } from './board-run';
import { probeContest } from './board-probe';

describe('probeContest', () => {
  it('always finds a contest on a fresh board', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const c = probeContest(newBoardRun(seed));
      expect(c, `seed ${String(seed)}`).toBeDefined();
      expect(c?.move.targetId).not.toBe(-1);
      expect(c?.fight.attackerHero).not.toBe('');
    }
  });
});

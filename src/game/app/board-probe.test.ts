import { describe, expect, it } from 'vitest';
import { isLegalMove, type Move } from '../../core';
import { newBoardRun } from './board-run';
import { probeContest } from './board-probe';

describe('probeContest', () => {
  it('always finds a contest on a fresh board', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const run = newBoardRun(seed);
      const c = probeContest(run);
      expect(c, `seed ${String(seed)}`).toBeDefined();
      expect(c?.move.targetId).not.toBe(-1);
      expect(isLegalMove(run.state, c?.move as Move)).toBe(true);
      expect(c?.fight.attackerHero).not.toBe('');
    }
  });
});

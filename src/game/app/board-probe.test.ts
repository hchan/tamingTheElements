import { describe, expect, it } from 'vitest';
import { newBoardRun } from './board-run';
import { probeContest } from './board-probe';

describe('probeContest', () => {
  it('always finds a contest on a fresh board', () => {
    const c = probeContest(newBoardRun(1));
    expect(c).toBeDefined();
    expect(c?.move.targetId).not.toBe(-1);
    expect(c?.fight.attackerHero).not.toBe('');
  });
});

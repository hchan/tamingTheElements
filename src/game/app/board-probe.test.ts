import { describe, expect, it } from 'vitest';
import { isLegalMove } from '../../core';
import { newBoardRun } from './board-run';
import { probeContest } from './board-probe';

describe('probeContest', () => {
  it('always finds a contest on a fresh board', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const run = newBoardRun(seed);
      const c = probeContest(run);
      if (c === undefined) throw new Error(`no contest for seed ${String(seed)}`);
      const attacker = run.state.pieces.find((p) => p.id === c.move.pieceId);
      const target = run.state.pieces.find((p) => p.id === c.move.targetId);
      expect(attacker?.side, `seed ${String(seed)} attacker`).toBe(run.state.turn);
      expect(target?.side, `seed ${String(seed)} target`).toBe(run.state.turn === 0 ? 1 : 0);
      expect(isLegalMove(run.state, c.move)).toBe(true);
      expect(c.fight.attackerHero).not.toBe('');
    }
  });
});

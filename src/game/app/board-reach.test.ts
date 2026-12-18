import { describe, expect, it } from 'vitest';
import { pieceAt, reachOf } from '../../core';
import { reachSquares } from './board-reach';
import { newBoardRun } from './board-run';

describe('reachSquares', () => {
  it('gives the side not to move a non-empty reach within its speed, contests on opposing pieces', () => {
    const { state } = newBoardRun(1);
    const enemy = state.pieces.find((p) => p.side !== state.turn);
    if (!enemy) throw new Error('no enemy piece');
    expect(enemy.side).not.toBe(state.turn);
    const sq = reachSquares(state, enemy.x, enemy.y);
    expect(sq.length).toBeGreaterThan(0);
    const r = reachOf(enemy.hero.speed);
    for (const s of sq) {
      expect(Math.max(Math.abs(s.x - enemy.x), Math.abs(s.y - enemy.y))).toBeLessThanOrEqual(r);
      const o = pieceAt(state, s.x, s.y);
      if (s.contest) expect(o && o.side !== enemy.side).toBe(true);
      else expect(o).toBeUndefined();
    }
  });

  it('is empty for an empty square and an ended run, and leaves the turn alone', () => {
    const { state } = newBoardRun(1);
    expect(reachSquares(state, 4, 4)).toEqual([]);
    const turn = state.turn;
    const enemy = state.pieces.find((p) => p.side !== turn);
    if (enemy) reachSquares(state, enemy.x, enemy.y);
    expect(state.turn).toBe(turn);
    const p = state.pieces[0];
    if (!p) throw new Error('no piece');
    state.endedBy = 'wipe';
    expect(reachSquares(state, p.x, p.y)).toEqual([]);
  });
});

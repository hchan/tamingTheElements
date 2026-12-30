import { describe, expect, it } from 'vitest';
import { applyMove, legalMoves, pieceAt, reachOf } from '../../core';
import { newCursor } from './board-cursor';
import { enableDemoPowerPoints } from './board-demo-points';
import { frameStep, newBoardFrameModel } from './board-frame';
import { reachSquares } from './board-reach';
import { newBoardRun } from './board-run';

describe('reachSquares', () => {
  it('gives the side not to move a non-empty reach within its speed, contests on opposing pieces', () => {
    const { state } = newBoardRun(1);
    const enemy = state.pieces.find((p) => p.side !== state.turn);
    if (!enemy) throw new Error('no enemy piece');
    expect(enemy.side).not.toBe(state.turn);
    const sq = reachSquares(state, enemy.x, enemy.y);
    expect(sq.length).toBe(12);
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

describe('R on the computer\'s hero with power points', () => {
  it('shows the reach it will have on its turn, from the points it holds now', () => {
    const run = newBoardRun(1);
    const points = enableDemoPowerPoints(run);
    const [holder, other] = run.state.pieces.filter((p) => p.side === 1);
    const point = points.find((p) => p.element === 'air' || p.element === 'fire');
    if (!holder || !other || !point) throw new Error('setup');
    holder.x = point.x;
    holder.y = point.y;

    const model = newBoardFrameModel(run, newCursor(other.x, other.y));
    const { items } = frameStep(model, { held: [], pressed: ['KeyR'], nowMs: 0, width: 800, height: 600, points });
    const shown = items.filter((i) => i.kind === 'reach').length;

    // The player steps aside; the computer's turn then starts and its perks apply.
    const step = legalMoves(run.state).find((m) => m.targetId === -1 && !points.some((p) => p.x === m.x && p.y === m.y));
    if (!step) throw new Error('no step');
    applyMove(run.state, step);
    expect(run.state.reachBonus?.[1]).toBe(1);
    expect(shown).toBe(legalMoves(run.state).filter((m) => m.pieceId === other.id).length);
  });
});

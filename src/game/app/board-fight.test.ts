import { describe, expect, it } from 'vitest';
import { BOARD_ROSTER, legalMoves, type Move } from '../../core';
import { finishFight } from './board-fight';
import { BOARD_KEY, loadBoardRun, newBoardRun, type BoardRun } from './board-run';
import { memoryStorage } from './online-quick-kit';

/** Plays plain steps until the mover has a contest available. */
function contestRun(): { run: BoardRun; move: Move } {
  for (let seed = 1; seed < 200; seed++) {
    const run = newBoardRun(seed);
    for (let i = 0; i < 40 && run.state.endedBy === null; i++) {
      const moves = legalMoves(run.state);
      const c = moves.find((m) => m.targetId !== -1);
      if (c) return { run, move: c };
      const step = moves[0];
      if (!step) break;
      finishFight(run, step, true);
    }
  }
  throw new Error('no contest found');
}

describe('finishFight', () => {
  it('a won contest removes the defender, counts the fight and saves under BOARD_KEY', () => {
    const { run, move } = contestRun();
    const before = run.state.pieces.length;
    const s = memoryStorage();
    const e = finishFight(run, move, true, s);
    expect(e.kind === 'contest' || e.kind === 'win').toBe(true);
    expect(run.fights).toBe(1);
    expect(run.state.pieces.some((p) => p.id === move.targetId)).toBe(false);
    expect(run.state.pieces.length).toBe(before - 1);
    expect(s.getItem(BOARD_KEY)).not.toBeNull();
    expect(loadBoardRun(s)?.fights).toBe(1);
  });

  it('a lost contest keeps the defender', () => {
    const { run, move } = contestRun();
    finishFight(run, move, false);
    expect(run.fights).toBe(1);
    expect(run.state.pieces.some((p) => p.id === move.targetId)).toBe(true);
  });

  it('a plain step returns a step event and no fight', () => {
    const run = newBoardRun(3);
    const step = legalMoves(run.state).find((m) => m.targetId === -1);
    if (!step) throw new Error('no step');
    expect(finishFight(run, step, true).kind).toBe('step');
    expect(run.fights).toBe(0);
  });

  it('a game-ending fight returns win', () => {
    const a = BOARD_ROSTER[0];
    const d = BOARD_ROSTER[1];
    if (!a || !d) throw new Error('roster');
    const run = newBoardRun(5);
    run.state.pieces.splice(0, run.state.pieces.length,
      { id: 1, hero: a, side: 0, hp: a.maxHealth, x: 0, y: 0 },
      { id: 2, hero: d, side: 1, hp: d.maxHealth, x: 1, y: 0 });
    run.state.turn = 0;
    const move = legalMoves(run.state).find((m) => m.targetId === 2);
    if (!move) throw new Error('no contest');
    const e = finishFight(run, move, true);
    expect(e).toEqual({ kind: 'win', endedBy: 'wipe', winner: 0 });
  });
});

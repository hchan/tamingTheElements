import { describe, expect, it } from 'vitest';
import { legalMoves, type Move, type Piece } from '../../core';
import { boardInput } from './board-controller';
import { newCursor, type BoardCursor } from './board-cursor';
import { newBoardRun, type BoardRun } from './board-run';

const confirmAction = { kind: 'confirm' } as const;

function runWith(move: (m: Move) => boolean): { run: BoardRun; m: Move; piece: Piece } {
  for (let seed = 1; seed < 200; seed++) {
    const run = newBoardRun(seed);
    for (let i = 0; i < 60; i++) {
      const moves = legalMoves(run.state);
      const m = moves.find(move);
      if (m) return { run, m, piece: run.state.pieces.find((p) => p.id === m.pieceId) as Piece };
      const plain = moves[0];
      if (!plain) break;
      const p = run.state.pieces.find((q) => q.id === plain.pieceId) as Piece;
      p.x = plain.x;
      p.y = plain.y;
      run.state.turn = run.state.turn === 0 ? 1 : 0;
    }
  }
  throw new Error('no such move found');
}

/** Cursor on the piece, selected through the reducer, then moved onto the target square. */
function aimed(run: BoardRun, piece: Piece, m: Move): BoardCursor {
  const sel = boardInput({ run, cursor: newCursor(piece.x, piece.y) }, confirmAction);
  return { ...sel.cursor, x: m.x, y: m.y };
}

describe('boardInput', () => {
  it('a dir move gives the cursor line', () => {
    const run = newBoardRun(1);
    const r = boardInput({ run, cursor: newCursor(0, 0) }, { kind: 'dir', dir: 'e' });
    expect(r.cursor).toMatchObject({ x: 1, y: 0 });
    expect(r.boardLine).toMatch(/square|Nexus/);
    expect(r.boardLine).toMatch(/empty\.$|health\.$/);
    expect(r.fight).toBeUndefined();
  });

  it('select gives "N targets"', () => {
    const { run, piece } = runWith((m) => m.targetId === -1);
    const r = boardInput({ run, cursor: newCursor(piece.x, piece.y) }, confirmAction);
    expect(r.cursor.selected).toBe(piece.id);
    expect(r.boardLine).toMatch(/selected, \d+ targets?\.$/);
    expect(r.cursor.targets.length).toBeGreaterThan(0);
  });

  it('confirming a step plays the move', () => {
    const { run, m, piece } = runWith((l) => l.targetId === -1);
    const turn = run.state.turn;
    const r = boardInput({ run, cursor: aimed(run, piece, m) }, confirmAction);
    expect(r.fight).toBeUndefined();
    expect(r.boardLine).toContain('moves to');
    expect(run.state.pieces.find((p) => p.id === piece.id)).toMatchObject({ x: m.x, y: m.y });
    expect(run.state.turn).not.toBe(turn);
    expect(r.cursor.selected).toBe(-1);
  });

  it('confirming a contest returns the fight without playing it', () => {
    const { run, m, piece } = runWith((l) => l.targetId !== -1);
    const before = { x: piece.x, y: piece.y, turn: run.state.turn, fights: run.fights, n: run.state.pieces.length };
    const r = boardInput({ run, cursor: aimed(run, piece, m) }, confirmAction);
    expect(r.fight).toMatchObject({ stage: expect.any(String) as string, matchSeed: expect.any(Number) as number });
    expect(r.pending).toEqual(m);
    expect(r.boardLine).toContain('attacks');
    expect({ x: piece.x, y: piece.y, turn: run.state.turn, fights: run.fights, n: run.state.pieces.length }).toEqual(before);
  });

  it('cancel clears the selection', () => {
    const { run, piece } = runWith((m) => m.targetId === -1);
    const sel = boardInput({ run, cursor: newCursor(piece.x, piece.y) }, confirmAction);
    expect(sel.cursor.selected).toBe(piece.id);
    const r = boardInput({ run, cursor: sel.cursor }, { kind: 'cancel' });
    expect(r.cursor).toMatchObject({ selected: -1, targets: [] });
  });

  it('pass is refused while a move exists, and hands the turn over when stuck', () => {
    const run = newBoardRun(1);
    const turn = run.state.turn;
    const refused = boardInput({ run, cursor: newCursor() }, { kind: 'pass' });
    expect(refused.boardLine).toBeUndefined();
    expect(run.state.turn).toBe(turn);
    run.state.pieces = run.state.pieces.filter((p) => p.side !== turn);
    const r = boardInput({ run, cursor: newCursor() }, { kind: 'pass' });
    expect(r.boardLine).toBe('Turn passed.');
  });
});

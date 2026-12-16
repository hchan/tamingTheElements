import { describe, expect, it } from 'vitest';
import { legalMoves, MAX_ROUNDS, type Move, type Piece } from '../../core';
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

/** A fresh run with a piece of the side to move placed next to the Nexus, so a plain step onto (4,4) is legal. */
function nexusStep(): { run: BoardRun; m: Move; piece: Piece } {
  const run = newBoardRun(1);
  const piece = run.state.pieces.find((p) => p.side === run.state.turn) as Piece;
  for (const [x, y] of [[4, 3], [3, 4], [5, 4], [4, 5], [3, 3], [5, 5], [3, 5], [5, 3]] as const) {
    piece.x = x;
    piece.y = y;
    const m = legalMoves(run.state).find((l) => l.pieceId === piece.id && l.targetId === -1 && l.x === 4 && l.y === 4);
    if (m) return { run, m, piece };
  }
  throw new Error('no step onto the Nexus');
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
    const n = r.cursor.targets.length;
    expect(r.boardLine).toMatch(new RegExp(`selected, ${String(n)} targets?\\.$`));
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

  it('a step onto the Nexus announces the hold; a step elsewhere does not', () => {
    const { run, m, piece } = nexusStep();
    const r = boardInput({ run, cursor: aimed(run, piece, m) }, confirmAction);
    expect(r.boardLine).toContain('Nexus held for 1 turn of 3.');
    const other = runWith((l) => l.targetId === -1 && !(l.x === 4 && l.y === 4));
    const r2 = boardInput({ run: other.run, cursor: aimed(other.run, other.piece, other.m) }, confirmAction);
    expect(r2.boardLine).not.toContain('held');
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

  it('a step onto a power point announces it before the Nexus hold; no points leaves the line unchanged', () => {
    const { run, m, piece } = nexusStep();
    const cursor = aimed(run, piece, m);
    const plain = boardInput({ run: structuredClone(run), cursor }, confirmAction).boardLine;
    const withPt = boardInput({ run, cursor, points: [{ x: m.x, y: m.y, element: 'fire' }] }, confirmAction).boardLine as string;
    expect(withPt).toContain('holds a fire power point, plus 1 reach.');
    expect(withPt.indexOf('moves to')).toBeLessThan(withPt.indexOf('power point'));
    expect(withPt.indexOf('power point')).toBeLessThan(withPt.indexOf('Nexus held'));
    expect(plain).not.toContain('power point');
    const off = nexusStep();
    const r = boardInput({ run: off.run, cursor: aimed(off.run, off.piece, off.m), points: [{ x: 0, y: 0, element: 'water' }] }, confirmAction);
    expect(r.boardLine).toBe(plain);
  });

  it('a last-round step with equal health ends in a draw and announces it', () => {
    const run = newBoardRun(1);
    run.state.turn = 1;
    run.state.round = MAX_ROUNDS;
    for (const p of run.state.pieces) p.hp = 5;
    const m = legalMoves(run.state).find((l) => l.targetId === -1) as Move;
    const piece = run.state.pieces.find((p) => p.id === m.pieceId) as Piece;
    const r = boardInput({ run, cursor: aimed(run, piece, m) }, confirmAction);
    expect(run.state).toMatchObject({ endedBy: 'cap', winner: -1 });
    expect(r.boardLine).toContain('Draw');
  });
});

describe('concede end reason', () => {
  it('records endedBy concede with the other side winning', () => {
    const run = newBoardRun(1);
    const side = run.state.turn;
    boardInput({ run, cursor: newCursor(0, 0) }, { kind: 'concede' });
    expect(run.state.endedBy).toBe('concede');
    expect(run.state.winner).toBe(side === 0 ? 1 : 0);
  });
});

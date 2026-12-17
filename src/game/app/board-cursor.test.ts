import { describe, expect, it } from 'vitest';
import { BOARD_SIZE, isLegalMove, legalMoves, newBoard, pieceAt, type BoardState, type Move, type Piece } from '../../core';
import { DIR_DELTAS, cancel, confirm, dirFromAxes, dirFromKeys, dirFromPad, moveCursor, newCursor, select, type BoardCursor, type BoardDir } from './board-cursor';

const LAST = BOARD_SIZE - 1;
const at = (x: number, y: number): BoardCursor => newCursor(x, y);

/** Plays plain steps until the side to move has a contest available. */
function firstContestState(): { s: BoardState; id: number; tx: number; ty: number } {
  for (let seed = 1; seed < 200; seed++) {
    const s = newBoard(seed);
    for (let i = 0; i < 60; i++) {
      const moves = legalMoves(s);
      const m = moves.find((l) => l.targetId !== -1);
      if (m) return { s, id: m.pieceId, tx: m.x, ty: m.y };
      const plain = moves[0];
      if (!plain) break;
      const p = s.pieces.find(((q) => q.id === plain.pieceId)) as Piece;
      p.x = plain.x;
      p.y = plain.y;
      s.turn = s.turn === 0 ? 1 : 0;
    }
  }
  throw new Error('no contest found');
}

describe('moveCursor', () => {
  it('clamps at every edge and corner', () => {
    expect(moveCursor(at(0, 4), 'w')).toMatchObject({ x: 0, y: 4 });
    expect(moveCursor(at(LAST, 4), 'e')).toMatchObject({ x: LAST, y: 4 });
    expect(moveCursor(at(4, 0), 'n')).toMatchObject({ x: 4, y: 0 });
    expect(moveCursor(at(4, LAST), 's')).toMatchObject({ x: 4, y: LAST });
    expect(moveCursor(at(0, 0), 'nw')).toMatchObject({ x: 0, y: 0 });
    expect(moveCursor(at(LAST, 0), 'ne')).toMatchObject({ x: LAST, y: 0 });
    expect(moveCursor(at(0, LAST), 'sw')).toMatchObject({ x: 0, y: LAST });
    expect(moveCursor(at(LAST, LAST), 'se')).toMatchObject({ x: LAST, y: LAST });
    expect(moveCursor(at(0, 0), 'w')).toMatchObject({ x: 0, y: 0 });
  });
  it('steps 8-way inside the board', () => {
    for (const d of Object.keys(DIR_DELTAS) as BoardDir[]) {
      const c = moveCursor(at(4, 4), d);
      expect([c.x - 4, c.y - 4]).toEqual([...DIR_DELTAS[d]]);
    }
  });
});

describe('select', () => {
  it('selects only a piece of the side to move, with targets from legalMoves', () => {
    const s = newBoard(1);
    const mine = s.pieces.find(((p) => p.side === s.turn)) as Piece;
    const c = select(at(mine.x, mine.y), s);
    expect(c.selected).toBe(mine.id);
    expect(c.targets).toEqual(legalMoves(s).filter((m) => m.pieceId === mine.id));
  });
  it('refuses an enemy piece and an empty square', () => {
    const s = newBoard(1);
    const enemy = s.pieces.find(((p) => p.side !== s.turn)) as Piece;
    const e = at(enemy.x, enemy.y);
    expect(select(e, s)).toBe(e);
    expect(pieceAt(s, 4, 4)).toBeUndefined();
    expect(select(at(4, 4), s).selected).toBe(-1);
  });
});

describe('confirm and cancel', () => {
  it('returns undefined for a non-target and with nothing selected', () => {
    const s = newBoard(1);
    const mine = s.pieces.find(((p) => p.side === s.turn)) as Piece;
    const sel = select(at(mine.x, mine.y), s);
    expect(confirm(at(mine.x, mine.y), s)).toBeUndefined();
    expect(confirm({ ...sel, x: LAST, y: LAST }, s)).toBeUndefined();
    expect(confirm({ ...sel, x: mine.x, y: mine.y }, s)).toBeUndefined();
  });
  it('returns the contest move on a contest square', () => {
    const { s, id, tx, ty } = firstContestState();
    const p = s.pieces.find(((q) => q.id === id)) as Piece;
    const sel = select(at(p.x, p.y), s);
    const m = confirm({ ...sel, x: tx, y: ty }, s);
    expect(m).toMatchObject({ pieceId: id, x: tx, y: ty, targetId: pieceAt(s, tx, ty)?.id });
    expect((m as Move).targetId).not.toBe(-1);
  });
  it('every move confirm returns is legal', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = newBoard(seed);
      for (const p of s.pieces.filter((q) => q.side === s.turn)) {
        const sel = select(at(p.x, p.y), s);
        for (const t of sel.targets) {
          const m = confirm({ ...sel, x: t.x, y: t.y }, s);
          expect(m).toMatchObject({ pieceId: p.id, x: t.x, y: t.y });
          expect(isLegalMove(s, m as Move)).toBe(true);
        }
      }
    }
  });
  it('cancel clears the selection and keeps the position', () => {
    const s = newBoard(1);
    const mine = s.pieces.find(((p) => p.side === s.turn)) as Piece;
    const c = cancel(select(at(mine.x, mine.y), s));
    expect(c).toEqual({ x: mine.x, y: mine.y, selected: -1, targets: [] });
  });
});

describe('determinism and input mapping', () => {
  it('same inputs give the same state and do not mutate the input', () => {
    const run = (): BoardCursor => {
      const s = newBoard(7);
      const mine = s.pieces.find(((p) => p.side === s.turn)) as Piece;
      return moveCursor(select(at(mine.x, mine.y), s), 'n');
    };
    const c0 = at(3, 3);
    const frozen = JSON.stringify(c0);
    moveCursor(c0, 'e');
    expect(JSON.stringify(c0)).toBe(frozen);
    expect(run()).toEqual(run());
  });
  it('keyboard and pad give the same dir values', () => {
    expect(dirFromKeys(['ArrowUp'])).toBe('n');
    expect(dirFromKeys(['KeyD', 'KeyS'])).toBe('se');
    expect(dirFromKeys(['ArrowLeft', 'ArrowRight'])).toBeUndefined();
    expect(dirFromPad(0, -1)).toBe('n');
    expect(dirFromPad(0.9, 0.8)).toBe('se');
    expect(dirFromPad(0.2, 0.3)).toBeUndefined();
    expect(dirFromKeys(['ArrowUp', 'ArrowLeft'])).toBe(dirFromPad(-1, -1));
  });
});

describe('dirFromAxes', () => {
  it('is undefined when centred', () => { expect(dirFromAxes(0, 0)).toBeUndefined(); });
  it('uses the sign only', () => { expect(dirFromAxes(5, -3)).toBe(dirFromAxes(1, -1)); });
  it('maps every DIR_DELTAS entry to its own key', () => {
    for (const d of Object.keys(DIR_DELTAS) as BoardDir[]) expect(dirFromAxes(DIR_DELTAS[d][0], DIR_DELTAS[d][1]), d).toBe(d);
  });
});

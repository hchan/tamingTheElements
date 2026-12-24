import { describe, expect, it } from 'vitest';
import { legalMoves, type Move, type Piece } from '../../core';
import { newCursor } from './board-cursor';
import { cellRect, screenBoard } from './board-layout';
import { frameStep, newBoardFrameModel, type BoardFrameModel } from './board-frame';
import { reachSquares } from './board-reach';
import { newBoardRun } from './board-run';

const W = 800;
const H = 600;
const base = { width: W, height: H };

function model(x: number, y: number): BoardFrameModel {
  return newBoardFrameModel(newBoardRun(1), newCursor(x, y));
}

function ownPiece(m: BoardFrameModel): Piece {
  const id = legalMoves(m.run.state)[0]?.pieceId;
  return m.run.state.pieces.find((p) => p.id === id) as Piece;
}

describe('frameStep', () => {
  it('holding a direction steps at t=0, waits at t=100, repeats at t=250', () => {
    const m = model(0, 0);
    const xs = [0, 100, 250].map((nowMs) => {
      const before = m.cursor.x;
      frameStep(m, { ...base, held: ['ArrowRight'], pressed: [], nowMs });
      return m.cursor.x - before;
    });
    expect(xs).toEqual([1, 0, 1]);
  });

  it('Enter on an own piece selects it and announces it', () => {
    const m = model(0, 0);
    const p = ownPiece(m);
    m.cursor = newCursor(p.x, p.y);
    const r = frameStep(m, { ...base, held: [], pressed: ['Enter'], nowMs: 0 });
    expect(m.cursor.selected).toBe(p.id);
    expect(r.line).toContain('selected');
  });

  it('a step onto a power point square announces it only when points are passed', () => {
    const stepLine = (withPoints: boolean): string | undefined => {
      const m = model(0, 0);
      const mv = legalMoves(m.run.state).find((l) => l.targetId === -1) as Move;
      const p = m.run.state.pieces.find((q) => q.id === mv.pieceId) as Piece;
      m.cursor = newCursor(p.x, p.y);
      frameStep(m, { ...base, held: [], pressed: ['Enter'], nowMs: 0 });
      m.cursor = { ...m.cursor, x: mv.x, y: mv.y };
      const points = withPoints ? [{ x: mv.x, y: mv.y, element: 'fire' as const }] : undefined;
      return frameStep(m, { ...base, held: [], pressed: ['Enter'], nowMs: 10, points }).line;
    };
    expect(stepLine(true)).toContain('power point');
    expect(stepLine(false)).toContain('moves to');
    expect(stepLine(false)).not.toContain('power point');
  });

  it('Escape clears the selection', () => {
    const m = model(0, 0);
    const p = ownPiece(m);
    m.cursor = newCursor(p.x, p.y);
    frameStep(m, { ...base, held: [], pressed: ['Enter'], nowMs: 0 });
    expect(m.cursor.selected).toBe(p.id);
    frameStep(m, { ...base, held: [], pressed: ['Escape'], nowMs: 10 });
    expect(m.cursor.selected).toBe(-1);
  });

  it('has exactly one cursor item at the cursor cell', () => {
    const m = model(3, 2);
    const r = frameStep(m, { ...base, held: [], pressed: ['KeyR', 'KeyX'], nowMs: 0 });
    const cursors = r.items.filter((i) => i.kind === 'cursor');
    expect(cursors).toHaveLength(1);
    expect(cursors[0]?.rect).toEqual(cellRect(screenBoard(W, H), 3, 2));
    expect(r.line).toBeUndefined();
  });

  it('R toggles the reach preview; items match reachSquares on a piece and none on an empty square', () => {
    const m = model(0, 0);
    const p = ownPiece(m);
    m.cursor = newCursor(p.x, p.y);
    const count = (): number => frameStep(m, { ...base, held: [], pressed: [], nowMs: 0 }).items.filter((i) => i.kind === 'reach').length;
    expect(count()).toBe(0);
    frameStep(m, { ...base, held: [], pressed: ['KeyR'], nowMs: 0 });
    expect(m.showReach).toBe(true);
    const want = reachSquares(m.run.state, p.x, p.y).length;
    expect(want).toBe(12);
    expect(count()).toBe(want);
    const empty = [...Array(64).keys()].map((i) => ({ x: i % 8, y: Math.floor(i / 8) })).find((q) => !m.run.state.pieces.some((pc) => pc.x === q.x && pc.y === q.y));
    m.cursor = newCursor(empty?.x ?? 0, empty?.y ?? 0);
    expect(count()).toBe(0);
    expect(m.showReach).toBe(true);
    frameStep(m, { ...base, held: [], pressed: ['KeyR'], nowMs: 0 });
    expect(m.showReach).toBe(false);
  });

  it('R on a piece announces its reach; R off or an empty square does not', () => {
    const m = model(0, 0);
    const p = ownPiece(m);
    m.cursor = newCursor(p.x, p.y);
    const on = frameStep(m, { ...base, held: [], pressed: ['KeyR'], nowMs: 0 });
    expect(on.line).toContain('can reach');
    const off = frameStep(m, { ...base, held: [], pressed: ['KeyR'], nowMs: 0 });
    expect(off.line ?? '').not.toContain('can reach');
    const empty = [...Array(64).keys()].map((i) => ({ x: i % 8, y: Math.floor(i / 8) })).find((q) => !m.run.state.pieces.some((pc) => pc.x === q.x && pc.y === q.y));
    m.cursor = newCursor(empty?.x ?? 0, empty?.y ?? 0);
    expect(frameStep(m, { ...base, held: [], pressed: ['KeyR'], nowMs: 0 }).line).toBeUndefined();
  });

  describe('pad', () => {
    it('A selects, B clears', () => {
      const m = model(0, 0);
      const p = ownPiece(m);
      m.cursor = newCursor(p.x, p.y);
      frameStep(m, { ...base, held: [], pressed: [], nowMs: 0, pad: { pressed: [0] } });
      expect(m.cursor.selected).toBe(p.id);
      frameStep(m, { ...base, held: [], pressed: [], nowMs: 1, pad: { pressed: [1] } });
      expect(m.cursor.selected).toBe(-1);
    });

    it('Y toggles the reach preview', () => {
      const m = model(0, 0);
      frameStep(m, { ...base, held: [], pressed: [], nowMs: 0, pad: { pressed: [3] } });
      expect(m.showReach).toBe(true);
      frameStep(m, { ...base, held: [], pressed: [], nowMs: 1, pad: { pressed: [3] } });
      expect(m.showReach).toBe(false);
    });

    it('axis right steps once at t=0 and not at t=100', () => {
      const m = model(0, 0);
      const xs = [0, 100].map((nowMs) => {
        const before = m.cursor.x;
        frameStep(m, { ...base, held: [], pressed: [], nowMs, pad: { pressed: [], axes: [1, 0] } });
        return m.cursor.x - before;
      });
      expect(xs).toEqual([1, 0]);
    });

    it('keys plus axis in the same frame step once', () => {
      const m = model(0, 0);
      frameStep(m, { ...base, held: ['ArrowRight'], pressed: [], nowMs: 0, pad: { pressed: [], axes: [1, 0] } });
      expect(m.cursor.x).toBe(1);
    });
  });

  describe('concede', () => {
    const tap = (m: BoardFrameModel, nowMs: number, keys: string[], buttons: number[] = []) =>
      frameStep(m, { ...base, held: [], pressed: keys, nowMs, pad: { pressed: buttons } });
    const ASK = 'Press Backspace again to give up.';

    it('the first Backspace only asks; a second press ends the run for the side to move', () => {
      const m = model(0, 0);
      const side = m.run.state.turn;
      const asked = tap(m, 0, ['Backspace']);
      expect(m.run.state.endedBy).toBeNull();
      expect(asked.line).toBe(ASK);
      expect(asked.urgent).toBe(true);
      const r = tap(m, 3999, ['Backspace']);
      expect(m.run.state.endedBy).toBe('concede');
      expect(m.run.state.winner).toBe(side === 0 ? 1 : 0);
      expect(r.line).toBe(side === 0 ? 'Player one concedes, player two wins.' : 'Player two concedes, player one wins.');
      expect(r.items.length).toBeGreaterThanOrEqual(m.run.state.pieces.length);
    });

    it('pad Select asks by its own name, then ends the run', () => {
      const m = model(0, 0);
      expect(tap(m, 0, [], [8]).line).toBe('Press Select again to give up.');
      expect(m.run.state.endedBy).toBeNull();
      tap(m, 100, [], [8]);
      expect(m.run.state.endedBy).toBe('concede');
    });

    it('the question lapses after 4 seconds, and says so', () => {
      const m = model(0, 0);
      tap(m, 0, ['Backspace']);
      expect(tap(m, 3999, []).line).toBeUndefined();
      expect(tap(m, 4000, []).line).toBe('Give up cancelled.');
      expect(tap(m, 4001, ['Backspace']).line).toBe(ASK);
      expect(m.run.state.endedBy).toBeNull();
    });

    it.each([
      ['a cursor step', { held: ['ArrowRight'], pressed: [] }],
      ['confirm', { held: [], pressed: ['Enter'] }],
      ['cancel', { held: [], pressed: ['Escape'] }],
      ['reach', { held: [], pressed: ['KeyR'] }],
      ['a pad stick step', { held: [], pressed: [], pad: { pressed: [], axes: [1, 0] as [number, number] } }],
    ])('%s drops the question', (_, other) => {
      const m = model(0, 0);
      tap(m, 0, ['Backspace']);
      frameStep(m, { ...base, ...other, nowMs: 100 });
      expect(tap(m, 200, ['Backspace']).line).toBe(ASK);
      expect(m.run.state.endedBy).toBeNull();
    });

    it('does nothing on an already ended run', () => {
      const m = model(0, 0);
      tap(m, 0, ['Backspace']);
      tap(m, 1, ['Backspace']);
      const winner = m.run.state.winner;
      m.run.state.turn = m.run.state.turn === 0 ? 1 : 0; // a second concede would otherwise flip the winner
      expect(tap(m, 10, ['Backspace']).line).toBeUndefined();
      expect(tap(m, 20, ['Backspace']).line).toBeUndefined();
      expect(m.run.state.winner).toBe(winner);
    });
  });

  it('reports points held only when points are passed', () => {
    const m = model(0, 0);
    const p = m.run.state.pieces[0] as Piece;
    const withPt = frameStep(m, { ...base, held: [], pressed: [], nowMs: 0, points: [{ x: p.x, y: p.y, element: 'fire' }] });
    expect(withPt.held).toBe(p.side === 0 ? 'Power points held: 1 - 0 of 1' : 'Power points held: 0 - 1 of 1');
    expect(frameStep(m, { ...base, held: [], pressed: [], nowMs: 1 }).held).toBeUndefined();
  });
});

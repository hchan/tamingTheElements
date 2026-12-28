import { describe, expect, it } from 'vitest';
import { isLegalMove, legalMoves, type Move } from '../../core';
import type { ArcadeAiLevel } from './arcade-pick';
import { AI_BEAT_MS, aiBoardMove, BoardAiTurn, isAiTurn } from './board-ai-turn';
import { newCursor } from './board-cursor';
import { newBoardFrameModel, type BoardFrameModel } from './board-frame';
import { newBoardRun, parseBoardRun, playMove, serializeBoardRun, type BoardRun } from './board-run';

/** A run after the player's first move, so side 1 is to move. */
function afterFirstMove(seed: number, level?: ArcadeAiLevel): BoardRun {
  const run = newBoardRun(seed, level);
  const m = legalMoves(run.state)[0];
  if (m === undefined) throw new Error('no move');
  playMove(run, m);
  return run;
}

describe('aiBoardMove', () => {
  it('gives a legal move for side 1, the same one for the same seed and turn', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const run = afterFirstMove(seed);
      const move = aiBoardMove(run);
      if (move === undefined) throw new Error('no AI move');
      expect(isLegalMove(run.state, move)).toBe(true);
      expect(run.state.pieces.find((p) => p.id === move.pieceId)?.side).toBe(1);
      const copy = parseBoardRun(serializeBoardRun(run));
      if (copy === undefined) throw new Error('no copy');
      expect(aiBoardMove(copy)).toEqual(move);
      expect(aiBoardMove(run)).toEqual(move);
    }
  });

  it('moves at the chosen level, and as Normal for an old save without one', () => {
    const seeds = Array.from({ length: 40 }, (_, i) => i + 1);
    const moveAt = (seed: number, level?: ArcadeAiLevel): string => JSON.stringify(aiBoardMove(afterFirstMove(seed, level)));
    expect(seeds.filter((s) => moveAt(s, 'easy') !== moveAt(s, 'normal')).length).toBeGreaterThan(10);
    for (const s of seeds) expect(moveAt(s)).toBe(moveAt(s, 'normal'));
    // Hard and Normal open alike, so they are told apart where a stronger enemy waits beside the Nexus: Normal steps on it, Hard does not.
    const nexusMove = (level?: ArcadeAiLevel): Move | undefined => {
      const run = newBoardRun(1, level);
      const [foe, own] = [0, 1].map((side) => run.state.pieces.find((p) => p.side === side));
      if (foe === undefined || own === undefined) throw new Error('no pieces');
      run.state.pieces = [
        { ...foe, hp: 90, x: 4, y: 2 },
        { ...own, hp: 50, x: 4, y: 6 },
      ];
      run.state.turn = 1;
      return aiBoardMove(run);
    };
    expect(nexusMove('normal')).toMatchObject({ x: 4, y: 4 });
    expect(nexusMove()).toEqual(nexusMove('normal'));
    expect(nexusMove('hard')).not.toEqual(nexusMove('normal'));
  });

  it('gives none for side 0', () => {
    expect(aiBoardMove(newBoardRun(1))).toBeUndefined();
  });

  it('gives none for an ended run', () => {
    const run = afterFirstMove(1);
    run.state.winner = 0;
    run.state.endedBy = 'concede';
    expect(isAiTurn(run)).toBe(false);
    expect(aiBoardMove(run)).toBeUndefined();
  });
});

describe('BoardAiTurn', () => {
  const model = (run: BoardRun): BoardFrameModel => newBoardFrameModel(run, newCursor());
  const at = (nowMs: number, o: { busy?: boolean; pressed?: string[]; padPressed?: number[] } = {}) => ({ nowMs, busy: false, pressed: [], padPressed: [], ...o });

  it('leaves the player turn alone', () => {
    expect(new BoardAiTurn().frame(model(newBoardRun(1)), at(0))).toBeUndefined();
  });

  it('drops the input until the beat has passed, then confirms its move', () => {
    const run = afterFirstMove(1);
    const m = model(run);
    const ai = new BoardAiTurn();
    expect(ai.frame(m, at(100, { pressed: ['Enter', 'Backspace'] }))).toEqual({ held: [], pressed: [] });
    expect(ai.frame(m, at(100 + AI_BEAT_MS - 1))).toEqual({ held: [], pressed: [] });
    const move = aiBoardMove(run);
    expect(ai.frame(m, at(100 + AI_BEAT_MS))).toEqual({ held: [], pressed: ['Enter'] });
    expect(m.cursor).toEqual({ x: move?.x, y: move?.y, selected: move?.pieceId, targets: [move] });
  });

  it('waits while a contest is open and counts a fresh beat after it', () => {
    const m = model(afterFirstMove(1));
    const ai = new BoardAiTurn();
    ai.frame(m, at(0));
    expect(ai.frame(m, at(5000, { busy: true }))).toEqual({ held: [], pressed: [] });
    expect(ai.frame(m, at(6000))).toEqual({ held: [], pressed: [] });
    expect(ai.frame(m, at(6000 + AI_BEAT_MS))?.pressed).toEqual(['Enter']);
  });

  it('after a failed contest it waits for a confirm key or pad A', () => {
    for (const retry of [{ pressed: ['Space'] }, { padPressed: [0] }]) {
      const m = model(afterFirstMove(1));
      const ai = new BoardAiTurn();
      ai.hold();
      ai.frame(m, at(0));
      expect(ai.frame(m, at(10 * AI_BEAT_MS, { pressed: ['KeyR'], padPressed: [1] }))?.pressed).toEqual([]);
      ai.frame(m, at(20 * AI_BEAT_MS, retry));
      ai.frame(m, at(30 * AI_BEAT_MS));
      expect(ai.frame(m, at(31 * AI_BEAT_MS))?.pressed).toEqual(['Enter']);
    }
  });
});

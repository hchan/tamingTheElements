import { describe, expect, it } from 'vitest';
import { BOARD_SIZE, legalMoves } from '../../core';
import {
  BOARD_KEY, clearBoardRun, fightFor, fightSeed, loadBoardRun, newBoardRun, parseBoardRun, playMove, saveBoardRun, serializeBoardRun,
} from './board-run';
import { memoryStorage } from './online-quick-kit';

describe('board run (slice C)', () => {
  it('round-trips through save and resume, mid-game', () => {
    const run = newBoardRun(7);
    for (let i = 0; i < 12; i++) {
      const m = legalMoves(run.state)[i % 5];
      if (!m) break;
      playMove(run, m, i % 2 === 0);
    }
    const s = memoryStorage();
    expect(saveBoardRun(s, run)).toBe(true);
    expect(s.getItem(BOARD_KEY)).not.toBeNull();
    const back = loadBoardRun(s);
    expect(back && serializeBoardRun(back)).toBe(serializeBoardRun(run));
    clearBoardRun(s);
    expect(loadBoardRun(s)).toBeUndefined();
  });

  it('rejects corrupt, missing and inconsistent saves', () => {
    expect(parseBoardRun(undefined)).toBeUndefined();
    expect(parseBoardRun('{nope')).toBeUndefined();
    const o = JSON.parse(serializeBoardRun(newBoardRun(1))) as { pieces: unknown[][] };
    o.pieces[0] = [0, 'nobody', 0, 1, 0, 0];
    expect(parseBoardRun(JSON.stringify(o))).toBeUndefined();
    expect(loadBoardRun(undefined)).toBeUndefined();
    expect(saveBoardRun(undefined, newBoardRun(1))).toBe(false);
  });

  it('rejects off-board pieces and negative counters, one field at a time', () => {
    interface Raw { round: number; fights: number; hold: number[]; pieces: [number, string, number, number, number, number][] }
    const base = serializeBoardRun(newBoardRun(5));
    const edit = (f: (o: Raw) => void): string => {
      const o = JSON.parse(base) as Raw;
      f(o);
      return JSON.stringify(o);
    };
    const bad = [
      edit((o) => { o.pieces[0]?.splice(4, 1, BOARD_SIZE); }),
      edit((o) => { o.pieces[0]?.splice(5, 1, -1); }),
      edit((o) => { o.pieces[0]?.splice(4, 1, -1); }),
      edit((o) => { o.pieces[0]?.splice(5, 1, BOARD_SIZE); }),
      edit((o) => { o.round = -1; }),
      edit((o) => { o.round = 0; }),
      edit((o) => { o.fights = -1; }),
      edit((o) => { o.hold = [-1, 0]; }),
      edit((o) => { o.hold = [0, -1]; }),
    ];
    for (const text of bad) expect(parseBoardRun(text)).toBeUndefined();
    const corner = edit((o) => {
      o.pieces = [[0, 'quarrak', 0, 1, BOARD_SIZE - 1, BOARD_SIZE - 1]];
    });
    const parsed = parseBoardRun(corner);
    expect(parsed?.state.pieces).toHaveLength(1);
    expect(parsed?.state.pieces[0]).toMatchObject({ id: 0, x: BOARD_SIZE - 1, y: BOARD_SIZE - 1 });
  });

  it('hands a contest to the fight and reads the result back into board health', () => {
    const run = newBoardRun(3);
    let contest = legalMoves(run.state).find((m) => m.targetId !== -1);
    for (let g = 0; g < 200 && !contest; g++) {
      const step = legalMoves(run.state)[g % 7];
      if (!step) break;
      playMove(run, step);
      contest = legalMoves(run.state).find((m) => m.targetId !== -1);
    }
    expect(contest).toBeDefined();
    const m = contest as NonNullable<typeof contest>;
    const req = fightFor(run, m);
    expect(req?.matchSeed).toBe(fightSeed(run));
    const before = run.state.pieces.length;
    const fights = run.fights;
    playMove(run, m, true);
    expect(run.fights).toBe(fights + 1);
    expect(run.state.pieces.length).toBe(before - 1);
    expect(fightFor(run, { pieceId: 0, x: 0, y: 0, targetId: -1 })).toBeUndefined();
  });

  it('is deterministic per seed', () => {
    expect(serializeBoardRun(newBoardRun(9))).toBe(serializeBoardRun(newBoardRun(9)));
    expect(fightSeed(newBoardRun(9))).not.toBe(fightSeed(newBoardRun(10)));
  });
});

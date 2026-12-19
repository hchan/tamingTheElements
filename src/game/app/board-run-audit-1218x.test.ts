import { describe, expect, it } from 'vitest';
import { legalMoves } from '../../core';
import { fightSeed, newBoardRun, playMove, serializeBoardRun } from './board-run';

describe('board run exact values (audit 1218x)', () => {
  it('fightSeed pins the integer mix over seed, turns and fights', () => {
    expect(fightSeed(newBoardRun(3))).toBe(830619170);
    const r = newBoardRun(3);
    r.fights = 2;
    expect(fightSeed(r)).toBe(-2127817600);
    const r3 = newBoardRun(3);
    playMove(r3, legalMoves(r3.state)[0] as ReturnType<typeof legalMoves>[number]);
    expect(fightSeed(r3)).toBe(-197858217);
  });
  it("fightSeed counts two turns per round", () => {
    const a = newBoardRun(3);
    const b = newBoardRun(3);
    b.state.round = 3;
    expect(fightSeed(b)).not.toBe(fightSeed(a));
    const c = newBoardRun(3);
    c.state.round = 2;
    c.state.turn = 1;
    const d = newBoardRun(3);
    d.state.round = 3;
    d.state.turn = 0;
    expect(fightSeed(d)).toBe(1011676918);
  });
  it('newBoardRun truncates the seed and serialises the opening state', () => {
    expect(newBoardRun(3.7).seed).toBe(3);
    const s = serializeBoardRun(newBoardRun(3));
    expect(s.startsWith('{"v":1,"seed":3,"fights":0,"turn":0,"round":1,"hold":[0,0],"winner":-1,"endedBy":null')).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';

import { seedSfc32 } from '../rng/seed';
import {
  BOARD_ROSTER, MAX_ROUNDS, NEXUS, applyMove, attackerWinsByHealth, bandOf, boardFromDraft, contestBand, draftDone, draftPick, isLegalMove,
  legalMoves, legalPicks, newBoard, newDraft, passTurn, pieceAt, randomDraft, reachOf, sideHealth,
} from './board';
import type { BoardHero, BoardState, Move, Piece, Side } from './board';

function hero(id: string, element: BoardHero['element'], maxHealth = 100, speed = 6): BoardHero {
  return { id, element, maxHealth, speed };
}
/** Empty board with hand-placed pieces. */
function setup(ps: Array<[Side, BoardHero, number, number, number?]>, turn: Side = 0): BoardState {
  const pieces: Piece[] = ps.map(([side, h, x, y, hp], id) => ({ id, hero: h, side, hp: hp ?? h.maxHealth, x, y }));
  return { pieces, turn, round: 1, hold: [0, 0], winner: -1, endedBy: null };
}
const mv = (s: BoardState, id: number, x: number, y: number): Move =>
  legalMoves(s).find((m) => m.pieceId === id && m.x === x && m.y === y) as Move;

function playout(seed: number): { log: string; s: BoardState } {
  const rng = seedSfc32(seed, 'board-playout');
  const s = newBoard(seed);
  const log: string[] = [];
  while (s.endedBy === null) {
    const moves = legalMoves(s);
    if (moves.length === 0) {
      passTurn(s);
      log.push('p');
      continue;
    }
    const m = rng.pick(moves);
    expect(isLegalMove(s, m)).toBe(true);
    applyMove(s, m, rng.int(2) === 0);
    log.push(`${String(m.pieceId)}.${String(m.x)}${String(m.y)}`);
  }
  return { log: log.join(','), s };
}

describe('geometry', () => {
  it('has bands of 32, 24, 16, 8 and 1 squares', () => {
    const n: Record<string, number> = {};
    for (let x = 0; x < 9; x++) for (let y = 0; y < 9; y++) n[bandOf(x, y)] = (n[bandOf(x, y)] ?? 0) + 1;
    expect(n).toEqual({ earth: 32, water: 24, air: 16, fire: 8, void: 1 });
    expect(bandOf(NEXUS, NEXUS)).toBe('void');
  });
  it('reach by speed', () => {
    expect([reachOf(8), reachOf(7), reachOf(6), reachOf(5), reachOf(4)]).toEqual([3, 3, 2, 2, 1]);
  });
});

describe('draft', () => {
  it('alternates, caps 2 per element, gives 8 each', () => {
    const d = randomDraft(5);
    expect(draftDone(d)).toBe(true);
    for (const side of [0, 1]) {
      const els = d.picks.filter((_, i) => i % 2 === side).map((i) => BOARD_ROSTER[i]?.element);
      expect(els).toHaveLength(8);
      for (const e of ['fire', 'water', 'air', 'earth']) expect(els.filter((x) => x === e)).toHaveLength(2);
    }
    expect(new Set(d.picks).size).toBe(16);
  });
  it('refuses a third of one element and a taken hero', () => {
    const d = newDraft();
    draftPick(d, 0); // side 0 fire
    draftPick(d, 6); // side 1
    draftPick(d, 1); // side 0 second fire
    draftPick(d, 7);
    expect(legalPicks(d)).not.toContain(2);
    expect(() => { draftPick(d, 2); }).toThrow(RangeError);
    expect(() => { draftPick(d, 6); }).toThrow(RangeError);
  });
  it('start position: near rows, empty centre column', () => {
    const s = boardFromDraft(randomDraft(1));
    expect(s.pieces).toHaveLength(16);
    expect(s.pieces.filter((p) => p.side === 0)).toHaveLength(8);
    expect(s.pieces.filter((p) => p.side === 1)).toHaveLength(8);
    expect(s.pieces.filter((p) => p.side === 0).every((p) => p.y === 0 && p.x !== 4)).toBe(true);
    expect(s.pieces.filter((p) => p.side === 1).every((p) => p.y === 8 && p.x !== 4)).toBe(true);
    expect(pieceAt(s, 4, 0)).toBeUndefined();
  });
});

describe('legal moves and reach', () => {
  it('a speed 4 piece moves one square in 8 directions', () => {
    const s = setup([[0, hero('a', 'fire', 100, 4), 4, 4], [1, hero('b', 'fire'), 0, 8]]);
    expect(legalMoves(s).filter((m) => m.pieceId === 0)).toHaveLength(8);
  });
  it('a speed 7 piece reaches 3 squares and cannot jump', () => {
    const fast = hero('a', 'fire', 100, 7);
    const boxed = setup([[0, fast, 0, 0], [0, hero('w', 'fire'), 1, 0], [0, hero('w2', 'fire'), 0, 1], [0, hero('w3', 'fire'), 1, 1], [1, hero('b', 'fire'), 8, 8]]);
    expect(legalMoves(boxed).filter((m) => m.pieceId === 0)).toHaveLength(0);
    const open = setup([[0, fast, 0, 0], [1, hero('b', 'fire'), 8, 8]]);
    const dests = legalMoves(open).filter((m) => m.pieceId === 0);
    expect(dests).toHaveLength(15);
    expect(dests.some((m) => m.x === 3 && m.y === 3)).toBe(true);
    expect(dests.some((m) => m.x === 4 && m.y === 0)).toBe(false);
  });
  it('an enemy is a contest and blocks the path; an own piece is not a move', () => {
    const s = setup([[0, hero('a', 'fire', 100, 6), 0, 0], [1, hero('b', 'fire'), 1, 0], [0, hero('c', 'fire'), 0, 1]]);
    const ms = legalMoves(s).filter((m) => m.pieceId === 0);
    expect(ms.find((m) => m.x === 1 && m.y === 0)?.targetId).toBe(1);
    expect(ms.some((m) => m.x === 0 && m.y === 1)).toBe(false);
  });
  it('only the side to move has moves', () => {
    const s = setup([[0, hero('a', 'fire'), 0, 0], [1, hero('b', 'fire'), 8, 8]]);
    expect(new Set(legalMoves(s).map((m) => m.pieceId))).toEqual(new Set([0]));
  });
});

describe('contest, heal, wipe-out', () => {
  it('winner takes the square, loses half the loser max health, loser leaves', () => {
    const s = setup([[0, hero('a', 'fire', 100, 6), 0, 0], [1, hero('b', 'water', 90), 1, 0], [1, hero('z', 'air'), 8, 8]]);
    const m = mv(s, 0, 1, 0);
    expect(contestBand(m)).toBe('earth');
    applyMove(s, m, true);
    expect(s.pieces.map((p) => p.id)).toEqual([0, 2]);
    expect(pieceAt(s, 1, 0)?.hp).toBe(55);
    expect(s.turn).toBe(1);
  });
  it('a defender win keeps its square, attacker leaves, hp never below 1', () => {
    const s = setup([[0, hero('a', 'fire', 400, 6), 0, 0], [1, hero('b', 'water', 100), 1, 0, 3], [1, hero('z', 'air'), 8, 8]]);
    applyMove(s, mv(s, 0, 1, 0), false);
    expect(pieceAt(s, 1, 0)?.hp).toBe(1);
    expect(s.pieces.some((p) => p.id === 0)).toBe(false);
  });
  it('time-over draw is decided by health, defender keeps ties', () => {
    const a = { hp: 50 } as Piece;
    expect(attackerWinsByHealth(a, { hp: 49 } as Piece)).toBe(true);
    expect(attackerWinsByHealth(a, { hp: 50 } as Piece)).toBe(false);
  });
  it('heals 10% on the own element at the start of the turn, capped at max', () => {
    // The fire band is ring 3, so (3,3) and (3,4) are fire squares.
    const s = setup([[0, hero('a', 'fire'), 0, 0], [1, hero('b', 'fire', 100, 6), 3, 3, 50], [1, hero('c', 'fire', 100, 6), 3, 4, 95]]);
    applyMove(s, mv(s, 0, 1, 0));
    expect(s.pieces.find((p) => p.id === 1)?.hp).toBe(60);
    expect(s.pieces.find((p) => p.id === 2)?.hp).toBe(100);
    expect(sideHealth(s, 1)).toBe(160);
  });
  it('wiping out a side ends the game', () => {
    const s = setup([[0, hero('a', 'fire', 100, 6), 0, 0], [1, hero('b', 'water'), 1, 0]]);
    applyMove(s, mv(s, 0, 1, 0), true);
    expect(s).toMatchObject({ winner: 0, endedBy: 'wipe' });
    expect(legalMoves(s)).toEqual([]);
  });
});

describe('Nexus hold', () => {
  it('3 own consecutive turns on the Nexus win; enemy turns do not add', () => {
    const s = setup([[0, hero('a', 'fire', 100, 6), 4, 3], [1, hero('b', 'fire', 100, 4), 0, 8], [0, hero('c', 'fire', 100, 4), 0, 0]]);
    applyMove(s, mv(s, 0, 4, 4)); // hold 1
    expect(s.hold).toEqual([1, 0]);
    applyMove(s, mv(s, 1, 0, 7));
    applyMove(s, mv(s, 2, 0, 1)); // piece a stays: hold 2
    expect(s.hold[0]).toBe(2);
    applyMove(s, mv(s, 1, 0, 8));
    expect(s.winner).toBe(-1);
    applyMove(s, mv(s, 2, 0, 0)); // hold 3
    expect(s).toMatchObject({ winner: 0, endedBy: 'nexus' });
  });
  it('losing the Nexus resets the hold', () => {
    const s = setup([[0, hero('a', 'fire', 100, 6), 4, 3], [1, hero('b', 'fire', 100, 6), 5, 5], [0, hero('c', 'fire', 100, 4), 0, 0]]);
    applyMove(s, mv(s, 0, 4, 4));
    expect(s.hold[0]).toBe(1);
    applyMove(s, mv(s, 1, 4, 4), true); // enemy takes the Nexus
    expect(s.hold).toEqual([0, 1]);
  });
});

describe('round cap', () => {
  it(`ends after ${String(MAX_ROUNDS)} rounds on total health`, () => {
    const s = setup([[0, hero('a', 'fire', 100, 4), 0, 0, 80], [1, hero('b', 'fire', 100, 4), 8, 8, 60]]);
    for (let i = 0; i < MAX_ROUNDS * 2; i++) {
      expect(s.endedBy).toBeNull();
      const p = s.pieces.find((q) => q.side === s.turn) as Piece;
      // Shuffle between two squares in the corner row.
      const to = p.side === 0 ? (p.y === 0 ? 1 : 0) : p.y === 8 ? 7 : 8;
      applyMove(s, mv(s, p.id, p.x, to));
    }
    expect(s).toMatchObject({ endedBy: 'cap', winner: 0, round: MAX_ROUNDS });
    expect(() => { passTurn(s); }).toThrow();
  });
  it('equal health at the cap is a tie', () => {
    const s = setup([[0, hero('a', 'earth', 100, 4), 0, 0], [1, hero('b', 'earth', 100, 4), 8, 8]]);
    s.round = MAX_ROUNDS;
    s.turn = 1;
    applyMove(s, mv(s, 1, 8, 7));
    expect(s).toMatchObject({ endedBy: 'cap', winner: -1 });
  });
});

describe('seeded playouts', () => {
  it('never make an illegal move and always end', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const { s } = playout(seed);
      expect(s.endedBy).not.toBeNull();
      expect(s.round).toBeLessThanOrEqual(MAX_ROUNDS);
    }
  });
  it('same seed gives the same game, another seed differs', () => {
    expect(playout(7).log).toBe(playout(7).log);
    expect(playout(7).log).not.toBe(playout(8).log);
  });
  it('rejects an illegal move', () => {
    const s = newBoard(3);
    expect(() => { applyMove(s, { pieceId: 0, x: 8, y: 8, targetId: -1 }); }).toThrow(RangeError);
  });
});

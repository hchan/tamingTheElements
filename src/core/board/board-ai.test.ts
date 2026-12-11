import { describe, expect, it } from 'vitest';

import { seedSfc32 } from '../rng/seed';
import { NEXUS, applyMove, attackerWinsByHealth, isLegalMove, legalMoves, newBoard, passTurn } from './board';
import type { BoardHero, BoardState, Piece, Side } from './board';
import { chooseBoardMove } from './board-ai';

function hero(id: string, element: BoardHero['element'], maxHealth = 100, speed = 6): BoardHero {
  return { id, element, maxHealth, speed };
}
function setup(ps: Array<[Side, BoardHero, number, number, number?]>, turn: Side = 0): BoardState {
  const pieces: Piece[] = ps.map(([side, h, x, y, hp], id) => ({ id, hero: h, side, hp: hp ?? h.maxHealth, x, y }));
  return { pieces, turn, round: 1, hold: [0, 0], winner: -1, endedBy: null };
}

describe('chooseBoardMove', () => {
  it('is always legal and repeatable over 200 seeds (also across a few plies)', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const s = newBoard(seed);
      const s2 = newBoard(seed);
      const r1 = seedSfc32(seed, 'board-ai');
      const r2 = seedSfc32(seed, 'board-ai');
      const diff = (['easy', 'normal', 'hard'] as const)[seed % 3] as 'easy' | 'normal' | 'hard';
      for (let ply = 0; ply < 6 && s.endedBy === null; ply++) {
        if (legalMoves(s).length === 0) {
          passTurn(s);
          passTurn(s2);
          continue;
        }
        const m = chooseBoardMove(s, r1, diff);
        expect(isLegalMove(s, m)).toBe(true);
        expect(chooseBoardMove(s2, r2, diff)).toEqual(m);
        const wins =
          m.targetId === -1 ||
          attackerWinsByHealth(s.pieces.find((p) => p.id === m.pieceId) as Piece, s.pieces.find((p) => p.id === m.targetId) as Piece);
        applyMove(s, m, wins);
        applyMove(s2, m, wins);
      }
    }
  });

  it('retreats a piece next to a stronger enemy', () => {
    const s = setup([[0, hero('weak', 'fire'), 3, 3, 30], [1, hero('strong', 'water'), 4, 3, 90]]);
    const m = chooseBoardMove(s, seedSfc32(1, 'board-ai'), 'normal');
    expect(m.pieceId).toBe(0);
    expect(m.targetId).toBe(-1);
    expect(Math.max(Math.abs(m.x - 4), Math.abs(m.y - 3))).toBeGreaterThan(2);
  });

  it('takes a free Nexus', () => {
    const s = setup([[0, hero('h', 'fire'), NEXUS, NEXUS - 2], [1, hero('e', 'water'), 0, 8]]);
    const m = chooseBoardMove(s, seedSfc32(2, 'board-ai'), 'normal');
    expect(m).toMatchObject({ pieceId: 0, x: NEXUS, y: NEXUS, targetId: -1 });
  });
});

import { describe, expect, it } from 'vitest';

import { seedSfc32 } from '../rng/seed';
import { NEXUS, bandOf, isLegalMove } from './board';
import type { BoardHero, BoardState, Piece, Side } from './board';
import { chooseBoardMove } from './board-ai';

function hero(id: string, element: BoardHero['element'], speed = 6): BoardHero {
  return { id, element, maxHealth: 100, speed };
}
function setup(ps: Array<[Side, BoardHero, number, number, number]>, turn: Side = 0): BoardState {
  const pieces: Piece[] = ps.map(([side, h, x, y, hp], id) => ({ id, hero: h, side, hp, x, y }));
  return { pieces, turn, round: 1, hold: [0, 0], winner: -1, endedBy: null };
}
const rng = (seed: number) => seedSfc32(seed, 'board-ai-mut');
const SEEDS = Array.from({ length: 25 }, (_, i) => i + 1);

describe('chooseBoardMove exact', () => {
  it('throws RangeError when no legal move exists', () => {
    const s = setup([[1, hero('e', 'fire'), 0, 0, 50]], 0);
    expect(() => chooseBoardMove(s, rng(1))).toThrow(RangeError);
  });

  it('attacks the strongest enemy it still beats (health gap sign and weight)', () => {
    for (const seed of SEEDS) {
      const s = setup([[0, hero('a', 'fire'), 1, 1, 100], [1, hero('w', 'water'), 2, 1, 20], [1, hero('b', 'air'), 1, 3, 80]]);
      expect(chooseBoardMove(s, rng(seed), 'normal')).toEqual({ pieceId: 0, x: 1, y: 3, targetId: 2 });
    }
  });

  it('never attacks an enemy it would lose to when a plain step exists', () => {
    for (const seed of SEEDS) {
      const s = setup([[0, hero('a', 'fire'), 1, 1, 50], [1, hero('b', 'air'), 1, 3, 80, ]]);
      const m = chooseBoardMove(s, rng(seed), 'normal');
      expect(m.targetId).toBe(-1);
      expect(isLegalMove(s, m)).toBe(true);
    }
  });

  it('takes the Nexus on normal even when it is unsafe, and refuses an unsafe Nexus on hard', () => {
    for (const seed of SEEDS) {
      const mk = () => setup([[0, hero('a', 'fire'), NEXUS, 2, 50], [1, hero('e', 'water'), NEXUS, 6, 90]]);
      expect(chooseBoardMove(mk(), rng(seed), 'normal')).toEqual({ pieceId: 0, x: NEXUS, y: NEXUS, targetId: -1 });
      const h = chooseBoardMove(mk(), rng(seed), 'hard');
      expect(h.x === NEXUS && h.y === NEXUS).toBe(false);
      expect(Math.max(Math.abs(h.x - NEXUS), Math.abs(h.y - 6))).toBeGreaterThan(2);
    }
  });

  it('hard takes a safe Nexus', () => {
    for (const seed of SEEDS) {
      const s = setup([[0, hero('a', 'fire'), NEXUS, 2, 50], [1, hero('e', 'water'), 0, 8, 90]]);
      expect(chooseBoardMove(s, rng(seed), 'hard')).toEqual({ pieceId: 0, x: NEXUS, y: NEXUS, targetId: -1 });
    }
  });

  it('contests an enemy holding the Nexus when it is weaker', () => {
    for (const seed of SEEDS) {
      const s = setup([[0, hero('a', 'fire'), NEXUS, 2, 100], [1, hero('e', 'water'), NEXUS, NEXUS, 10]]);
      expect(chooseBoardMove(s, rng(seed), 'normal')).toEqual({ pieceId: 0, x: NEXUS, y: NEXUS, targetId: 1 });
    }
  });

  it('a piece holding the Nexus stays and another piece moves instead', () => {
    for (const seed of SEEDS) {
      const s = setup([[0, hero('a', 'fire'), 0, 0, 100], [0, hero('h', 'water'), NEXUS, NEXUS, 100], [1, hero('e', 'air'), NEXUS, 5, 10]]);
      const m = chooseBoardMove(s, rng(seed), 'normal');
      expect(m.pieceId).toBe(0);
      expect(m.targetId).toBe(-1);
    }
  });

  it('an enemy-held Nexus gives no hold exemption to the mover', () => {
    for (const seed of SEEDS) {
      const s = setup([[0, hero('a', 'fire'), NEXUS, 5, 100], [1, hero('e', 'air'), NEXUS, NEXUS, 10]]);
      const m = chooseBoardMove(s, rng(seed), 'normal');
      expect(m).toEqual({ pieceId: 0, x: NEXUS, y: NEXUS, targetId: 1 });
    }
  });

  it('retreats the lowest-health threatened piece first, ties by lower id', () => {
    for (const seed of SEEDS) {
      const low = setup([[0, hero('a', 'fire'), 1, 1, 50], [0, hero('b', 'fire'), 7, 7, 30], [1, hero('e', 'water'), 3, 1, 100], [1, hero('f', 'water'), 5, 7, 100]]);
      expect(chooseBoardMove(low, rng(seed), 'normal').pieceId).toBe(1);
      const tie = setup([[0, hero('a', 'fire'), 1, 1, 40], [0, hero('b', 'fire'), 7, 7, 40], [1, hero('e', 'water'), 3, 1, 100], [1, hero('f', 'water'), 5, 7, 100]]);
      expect(chooseBoardMove(tie, rng(seed), 'normal').pieceId).toBe(0);
    }
  });

  it('a retreating piece prefers a safe winning attack over a plain step', () => {
    for (const seed of SEEDS) {
      const s = setup([[0, hero('a', 'fire'), 3, 3, 60], [1, hero('big', 'water'), 5, 5, 100], [1, hero('weak', 'air'), 1, 3, 10]]);
      expect(chooseBoardMove(s, rng(seed), 'normal')).toEqual({ pieceId: 0, x: 1, y: 3, targetId: 2 });
    }
  });

  it('a threat only counts when the enemy reaches the square and wins by health', () => {
    for (const seed of SEEDS) {
      // enemy equal health (defender keeps the square) and a slow enemy (reach 1) do not endanger piece 0 at (1,1).
      const eq = setup([[0, hero('a', 'fire'), 1, 1, 50], [1, hero('e', 'water'), 3, 1, 50]]);
      const slow = setup([[0, hero('a', 'fire'), 1, 1, 50], [1, hero('e', 'water', 4), 3, 1, 90]]);
      for (const s of [eq, slow]) {
        const m = chooseBoardMove(s, rng(seed), 'normal');
        expect(m.pieceId).toBe(0);
        expect(bandOf(m.x, m.y)).not.toBe('earth');
      }
    }
  });

  it('steps prefer the own element band, then the Nexus', () => {
    for (const seed of SEEDS) {
      const s = setup([[0, hero('a', 'air'), 1, 1, 50], [1, hero('e', 'water'), 8, 8, 10]]);
      const m = chooseBoardMove(s, rng(seed), 'normal');
      expect(bandOf(m.x, m.y)).toBe('air');
      expect(m.targetId).toBe(-1);
    }
  });

  it('easy mixes in random picks; normal never does', () => {
    let easyOff = 0;
    for (const seed of SEEDS) {
      const mk = () => setup([[0, hero('a', 'fire'), 1, 1, 100], [1, hero('w', 'water'), 2, 1, 20], [1, hero('b', 'air'), 1, 3, 80]]);
      const best = { pieceId: 0, x: 1, y: 3, targetId: 2 };
      expect(chooseBoardMove(mk(), rng(seed), 'normal')).toEqual(best);
      const m = chooseBoardMove(mk(), rng(seed), 'easy');
      expect(isLegalMove(mk(), m)).toBe(true);
      if (m.x !== best.x || m.y !== best.y) easyOff++;
      // an even first draw is the random branch; any other draw falls through to the normal choice
      if (rng(seed).int(2) !== 0) expect(m).toEqual(best);
    }
    expect(easyOff).toBeGreaterThan(5);
    expect(easyOff).toBeLessThan(25);
  });
});

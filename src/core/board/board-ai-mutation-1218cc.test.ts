/**
 * Mutation audit 1218cc for board-ai.ts. Tests only; scenarios are built so the expected move does not depend on the tie-break stream
 * unless a test says so.
 * Equivalent mutants (no test can kill them): passing -1 instead of m.targetId as ignoreId for safe-landing checks (a sound attack target is always weaker than the attacker, so it never counts as a threat); `a.id - b.id` tie-break in the
 * endangered sort (ids are tried in order but the first with a safe move wins, so only a full tie differs); `>` vs `>=` in best()
 * (equal scores are broken by the seeded stream, and the stream is fixed per seed but arbitrary).
 */
import { describe, expect, it } from 'vitest';
import { seedSfc32 } from '../rng/seed';
import { NEXUS, legalMoves } from './board';
import type { BoardHero, BoardState, Piece, Side } from './board';
import { chooseBoardMove } from './board-ai';

function hero(id: string, element: BoardHero['element'], maxHealth = 100, speed = 6): BoardHero {
  return { id, element, maxHealth, speed };
}
type P = [Side, BoardHero, number, number, number?];
function setup(ps: P[], turn: Side = 0): BoardState {
  const pieces: Piece[] = ps.map(([side, h, x, y, hp], id) => ({ id, hero: h, side, hp: hp ?? h.maxHealth, x, y }));
  return { pieces, turn, round: 1, hold: [0, 0], winner: -1, endedBy: null };
}
const rng = (seed = 1) => seedSfc32(seed, 'board-ai');
const cheb = (ax: number, ay: number, bx: number, by: number) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

describe('chooseBoardMove mutation audit', () => {
  it('throws when there is no legal move', () => {
    const s = setup([[0, hero('a', 'fire'), 1, 1]]);
    s.endedBy = 'concede';
    expect(() => chooseBoardMove(s, rng())).toThrow(RangeError);
    expect(() => chooseBoardMove(s, rng())).toThrow('no legal board move');
  });

  it('easy plays a uniformly random legal move half the time, otherwise the normal choice', () => {
    const s = setup([
      [0, hero('a', 'fire'), 0, 0],
      [0, hero('b', 'air'), 8, 8],
      [1, hero('e', 'water'), 4, 0, 40],
    ]);
    let randomPicks = 0;
    let normalPicks = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const probe = rng(seed);
      const coin = probe.int(2);
      const expected = coin === 0 ? probe.pick(legalMoves(s)) : chooseBoardMove(s, probe, 'normal');
      expect(chooseBoardMove(s, rng(seed), 'easy')).toEqual(expected);
      if (coin === 0) randomPicks++;
      else normalPicks++;
    }
    expect(randomPicks).toBeGreaterThan(5);
    expect(normalPicks).toBeGreaterThan(5);
  });

  it('retreats the lowest-health endangered piece first', () => {
    const s = setup([
      [0, hero('a', 'fire'), 3, 3, 50],
      [0, hero('b', 'fire'), 5, 5, 20],
      [1, hero('s', 'water', 100, 4), 4, 4, 100],
    ]);
    const m = chooseBoardMove(s, rng(), 'normal');
    expect(m.pieceId).toBe(1);
    expect(m.targetId).toBe(-1);
    expect(cheb(m.x, m.y, 4, 4)).toBeGreaterThan(1);
  });

  it('a retreating piece prefers a safe attack over a safe step', () => {
    const s = setup([
      [0, hero('m', 'fire'), 1, 1, 50],
      [1, hero('s', 'water', 100, 4), 2, 1, 100],
      [1, hero('w', 'water', 100, 4), 1, 3, 10],
    ]);
    for (let seed = 1; seed <= 10; seed++) {
      expect(chooseBoardMove(s, rng(seed), 'normal')).toEqual({ pieceId: 0, x: 1, y: 3, targetId: 2 });
    }
  });

  it('never picks a losing attack when it can step instead', () => {
    const s = setup([
      [0, hero('m', 'fire', 100, 4), 0, 0, 30],
      [1, hero('s', 'water', 100, 4), 1, 1, 90],
    ]);
    for (let seed = 1; seed <= 10; seed++) {
      const m = chooseBoardMove(s, rng(seed), 'normal');
      expect(m.targetId).toBe(-1);
    }
  });

  it('takes the Nexus on normal even when landing is unsafe, but hard refuses', () => {
    const s = setup([
      [0, hero('m', 'fire'), NEXUS, 2, 50],
      [1, hero('s', 'water', 100, 8), 6, 6, 90],
    ]);
    expect(chooseBoardMove(s, rng(), 'normal')).toEqual({ pieceId: 0, x: NEXUS, y: NEXUS, targetId: -1 });
    const h = chooseBoardMove(s, rng(), 'hard');
    expect(h.x === NEXUS && h.y === NEXUS).toBe(false);
  });

  it('takes the Nexus on hard when landing is safe', () => {
    const s = setup([
      [0, hero('m', 'fire'), NEXUS, 2],
      [1, hero('e', 'water', 100, 4), 0, 8],
    ]);
    expect(chooseBoardMove(s, rng(), 'hard')).toEqual({ pieceId: 0, x: NEXUS, y: NEXUS, targetId: -1 });
  });

  it('attacks the strongest beatable target (smallest health gap) with a safe landing', () => {
    const s = setup([
      [0, hero('m', 'fire'), 0, 4, 60],
      [1, hero('a', 'water', 100, 4), 2, 4, 10],
      [1, hero('b', 'water', 100, 4), 2, 2, 40],
    ]);
    for (let seed = 1; seed <= 10; seed++) {
      expect(chooseBoardMove(s, rng(seed), 'normal')).toMatchObject({ pieceId: 0, x: 2, y: 2, targetId: 2 });
    }
  });

  it('normal attacks into danger, hard prefers a safe step', () => {
    const s = setup([
      [0, hero('m', 'fire'), 0, 2, 60],
      [1, hero('w', 'water', 100, 4), 2, 2, 10],
      [1, hero('s', 'earth', 100, 8), 5, 2, 90],
    ]);
    const n = chooseBoardMove(s, rng(), 'normal');
    expect(n).toMatchObject({ pieceId: 0, x: 2, y: 2, targetId: 1 });
    const h = chooseBoardMove(s, rng(), 'hard');
    expect(h.targetId).toBe(-1);
    expect(cheb(h.x, h.y, 5, 2)).toBeGreaterThan(3);
  });

  it('steps toward the Nexus, and prefers its own element band', () => {
    const toward = setup([
      [0, hero('a', 'air'), 0, 0],
      [1, hero('e', 'water', 100, 4), 8, 8],
    ]);
    for (let seed = 1; seed <= 10; seed++) {
      expect(chooseBoardMove(toward, rng(seed), 'normal')).toEqual({ pieceId: 0, x: 2, y: 2, targetId: -1 });
    }
    const own = setup([
      [0, hero('w', 'water', 100, 4), 1, 1],
      [1, hero('e', 'fire', 100, 4), 8, 0],
    ]);
    for (let seed = 1; seed <= 20; seed++) {
      const m = chooseBoardMove(own, rng(seed), 'normal');
      expect([`1,2`, `2,1`]).toContain(`${String(m.x)},${String(m.y)}`);
    }
  });

  it('a piece holding the Nexus stays while another piece can move', () => {
    const s = setup([
      [0, hero('h', 'fire'), NEXUS, NEXUS],
      [0, hero('b', 'air'), 0, 0],
      [1, hero('e', 'water', 100, 4), 8, 8],
    ]);
    for (let seed = 1; seed <= 10; seed++) {
      expect(chooseBoardMove(s, rng(seed), 'normal')).toEqual({ pieceId: 1, x: 2, y: 2, targetId: -1 });
    }
  });

  it('an enemy on the Nexus does not freeze our pieces: we may attack it', () => {
    const s = setup([
      [0, hero('a', 'fire'), NEXUS, 2, 90],
      [1, hero('e', 'water', 100, 4), NEXUS, NEXUS, 20],
    ]);
    expect(chooseBoardMove(s, rng(), 'normal')).toEqual({ pieceId: 0, x: NEXUS, y: NEXUS, targetId: 1 });
  });

  it('friendly pieces are not threats', () => {
    const s = setup([
      [0, hero('m', 'earth', 100, 6), 4, 0, 30],
      [0, hero('f', 'air', 100, 4), 4, 1, 90],
      [1, hero('e', 'water', 100, 4), 8, 8],
    ]);
    for (let seed = 1; seed <= 5; seed++) {
      const m = chooseBoardMove(s, rng(seed), 'normal');
      expect(m.pieceId).toBe(1);
      expect(m.y).toBe(2);
    }
  });

  it('an enemy that would lose the contest is not a threat', () => {
    const s = setup([
      [0, hero('f', 'fire'), NEXUS, 2],
      [0, hero('m', 'earth', 100, 4), 0, 0, 90],
      [1, hero('w', 'water', 100, 4), 1, 1, 10],
    ]);
    for (let seed = 1; seed <= 5; seed++) {
      expect(chooseBoardMove(s, rng(seed), 'normal')).toEqual({ pieceId: 0, x: NEXUS, y: NEXUS, targetId: -1 });
    }
  });

  it('the Nexus holder does not attack and other pieces move instead', () => {
    const s = setup([
      [0, hero('h', 'fire'), NEXUS, NEXUS, 100],
      [0, hero('b', 'air'), 0, 0],
      [1, hero('w', 'water', 100, 4), NEXUS, 5, 10],
    ]);
    for (let seed = 1; seed <= 5; seed++) {
      expect(chooseBoardMove(s, rng(seed), 'normal')).toMatchObject({ pieceId: 1, targetId: -1 });
    }
  });

  it('with only losing attacks available it still returns a legal move', () => {
    const s = setup([
      [0, hero('m', 'fire', 100, 4), 0, 0, 10],
      [1, hero('a', 'water', 100, 4), 0, 1],
      [1, hero('b', 'water', 100, 4), 1, 0],
      [1, hero('c', 'water', 100, 4), 1, 1],
    ]);
    const m = chooseBoardMove(s, rng(), 'normal');
    expect(m.pieceId).toBe(0);
    expect(m.targetId).not.toBe(-1);
    expect(legalMoves(s)).toContainEqual(m);
  });

  it('the side to move is respected (side 1 picks its own piece)', () => {
    const s = setup(
      [
        [0, hero('a', 'fire'), 0, 0],
        [1, hero('e', 'water'), 8, 8],
      ],
      1,
    );
    expect(chooseBoardMove(s, rng(), 'normal').pieceId).toBe(1);
  });
});

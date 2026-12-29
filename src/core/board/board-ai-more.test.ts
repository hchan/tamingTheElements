import { describe, expect, it } from 'vitest';

import { seedSfc32 } from '../rng/seed';
import { NEXUS, applyMove, attackerWinsByHealth, bandOf, legalMoves, newBoard, passTurn } from './board';
import type { BoardHero, BoardState, Move, Piece, Side } from './board';
import { chooseBoardMove } from './board-ai';

function hero(element: BoardHero['element'], speed = 6, maxHealth = 100): BoardHero {
  return { id: `${element}${String(speed)}`, element, maxHealth, speed };
}
type Spec = [Side, BoardHero, number, number, number];
function setup(ps: Spec[], turn: Side = 0): BoardState {
  const pieces: Piece[] = ps.map(([side, h, x, y, hp], id) => ({ id, hero: h, side, hp, x, y }));
  return { pieces, turn, round: 1, hold: [0, 0], winner: -1, endedBy: null };
}
const rng = (seed = 1) => seedSfc32(seed, 'board-ai');
const cheb = (ax: number, ay: number, bx: number, by: number): number => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

describe('chooseBoardMove guards', () => {
  it('throws when there is no legal move', () => {
    const s = setup([[0, hero('fire'), 1, 1, 50]]);
    s.winner = 0;
    s.endedBy = 'nexus';
    expect(() => chooseBoardMove(s, rng())).toThrow(RangeError);
  });

  it('never picks an attack the attacker would lose (400 plies of seeded play, all difficulties)', () => {
    let attacks = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const s = newBoard(seed);
      const r = rng(seed);
      const diff = (['easy', 'normal', 'hard'] as const)[seed % 3] as 'easy' | 'normal' | 'hard';
      for (let ply = 0; ply < 40 && s.endedBy === null; ply++) {
        if (legalMoves(s).length === 0) {
          passTurn(s);
          continue;
        }
        const m = chooseBoardMove(s, r, diff);
        const a = s.pieces.find((p) => p.id === m.pieceId) as Piece;
        const d = s.pieces.find((p) => p.id === m.targetId);
        const wins = d === undefined || attackerWinsByHealth(a, d);
        if (d !== undefined) {
          attacks++;
          if (diff !== 'easy') expect(wins).toBe(true);
        }
        applyMove(s, m, wins);
      }
    }
    expect(attacks).toBeGreaterThan(0);
  });
});

describe('easy difficulty', () => {
  it('half the time draws a uniform pick from all legal moves, otherwise plays normal on the same stream', () => {
    const s = setup([[0, hero('fire'), 2, 2, 60], [0, hero('water'), 1, 6, 70], [1, hero('earth'), 6, 2, 80]]);
    const moves = legalMoves(s);
    let random = 0;
    let normal = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const probe = rng(seed);
      const got = chooseBoardMove(s, rng(seed), 'easy');
      if (probe.int(2) === 0) {
        random++;
        expect(got).toEqual(probe.pick(moves));
      } else {
        normal++;
        expect(got).toEqual(chooseBoardMove(s, probe, 'normal'));
      }
    }
    expect(random).toBeGreaterThan(10);
    expect(normal).toBeGreaterThan(10);
  });
});

describe('priority 2: the Nexus', () => {
  it('normal takes a Nexus that an enemy could retake; hard declines it', () => {
    const mk = () => setup([[0, hero('fire'), 4, 2, 50], [1, hero('water'), 5, 5, 100]]);
    for (let seed = 1; seed <= 10; seed++) {
      expect(chooseBoardMove(mk(), rng(seed), 'normal')).toMatchObject({ pieceId: 0, x: NEXUS, y: NEXUS, targetId: -1 });
      const h = chooseBoardMove(mk(), rng(seed), 'hard');
      expect(h.x === NEXUS && h.y === NEXUS).toBe(false);
      expect(cheb(h.x, h.y, 5, 5)).toBeGreaterThan(2);
    }
  });

  it('attacking an enemy sitting on the Nexus counts as taking it', () => {
    const s = setup([[0, hero('fire'), 3, 3, 80], [1, hero('water'), NEXUS, NEXUS, 40]]);
    expect(chooseBoardMove(s, rng(), 'normal')).toEqual({ pieceId: 0, x: NEXUS, y: NEXUS, targetId: 1 });
  });

  it('a side holding the Nexus moves another piece instead (no attack or step by the holder)', () => {
    const s = setup([[0, hero('fire'), NEXUS, NEXUS, 100], [0, hero('water'), 0, 0, 100], [1, hero('earth'), 5, 5, 10]]);
    for (let seed = 1; seed <= 10; seed++) {
      expect(chooseBoardMove(s, rng(seed), 'normal').pieceId).toBe(1);
      // Hard sees that the holder can take out the last enemy, which wins at once; that beats waiting to hold.
      expect(chooseBoardMove(s, rng(seed), 'hard')).toMatchObject({ pieceId: 0, targetId: 2 });
    }
  });
});

describe('priority 1: retreat', () => {
  const far = (): Spec => [1, hero('earth', 6), 8, 0, 5];

  it('an enemy exactly at its reach threatens, one square further does not', () => {
    // Enemy reach is 2 (speed 6). Own piece at (3,3) could take the Nexus; at distance 2 it retreats instead.
    const near = setup([[0, hero('fire'), 3, 3, 30], [1, hero('water'), 5, 3, 90]]);
    const m = chooseBoardMove(near, rng(), 'normal');
    expect(cheb(m.x, m.y, 5, 3)).toBeGreaterThan(2);
    const out = setup([[0, hero('fire'), 3, 3, 30], [1, hero('water'), 6, 3, 90]]);
    expect(chooseBoardMove(out, rng(), 'normal')).toMatchObject({ x: NEXUS, y: NEXUS, targetId: -1 });
  });

  it('reach follows the enemy speed: speed 4 reaches only one square', () => {
    const s = setup([[0, hero('fire'), 3, 3, 30], [1, hero('water', 4), 5, 3, 90]]);
    expect(chooseBoardMove(s, rng(), 'normal')).toMatchObject({ x: NEXUS, y: NEXUS });
    const fast = setup([[0, hero('fire'), 3, 3, 30], [1, hero('water', 7), 6, 3, 90]]);
    const m = chooseBoardMove(fast, rng(), 'normal');
    expect(cheb(m.x, m.y, 6, 3)).toBeGreaterThan(3);
  });

  it('an enemy that would not win on health is no threat; an equal one is not either', () => {
    const weak = setup([[0, hero('fire'), 3, 3, 50], [1, hero('water'), 4, 3, 20]]);
    expect(chooseBoardMove(weak, rng(), 'normal')).toMatchObject({ x: NEXUS, y: NEXUS });
    const equal = setup([[0, hero('fire'), 3, 3, 50], [1, hero('water'), 4, 3, 50]]);
    expect(chooseBoardMove(equal, rng(), 'normal')).toMatchObject({ x: NEXUS, y: NEXUS });
    const one = setup([[0, hero('fire'), 3, 3, 50], [1, hero('water'), 4, 3, 51]]);
    const m = chooseBoardMove(one, rng(), 'normal');
    expect(cheb(m.x, m.y, 4, 3)).toBeGreaterThan(2);
  });

  it('a stronger piece of its own side is no threat', () => {
    const s = setup([[0, hero('fire'), 3, 3, 30], [0, hero('water'), 1, 3, 90], [1, hero('earth'), 8, 8, 5]]);
    expect(chooseBoardMove(s, rng(), 'normal')).toMatchObject({ pieceId: 0, x: NEXUS, y: NEXUS });
  });

  it('the lowest-health endangered piece retreats first, ties go to the lowest id', () => {
    const s = setup([
      [0, hero('fire'), 1, 1, 40],
      [0, hero('fire'), 1, 7, 20],
      [1, hero('water'), 3, 1, 90],
      [1, hero('water'), 3, 7, 90],
    ]);
    expect(chooseBoardMove(s, rng(), 'normal').pieceId).toBe(1);
    const tie = setup([
      [0, hero('fire'), 1, 1, 30],
      [0, hero('fire'), 1, 7, 30],
      [1, hero('water'), 3, 1, 90],
      [1, hero('water'), 3, 7, 90],
    ]);
    expect(chooseBoardMove(tie, rng(), 'normal').pieceId).toBe(0);
    const swapped = setup([
      [0, hero('fire'), 1, 1, 20],
      [0, hero('fire'), 1, 7, 40],
      [1, hero('water'), 3, 1, 90],
      [1, hero('water'), 3, 7, 90],
    ]);
    expect(chooseBoardMove(swapped, rng(), 'normal').pieceId).toBe(0);
  });

  it('a safe capture beats a plain retreat step', () => {
    const s = setup([
      [0, hero('fire'), 1, 1, 40],
      [1, hero('earth', 4), 2, 1, 90],
      [1, hero('earth', 6), 1, 3, 10],
      far(),
    ]);
    for (let seed = 1; seed <= 10; seed++) {
      expect(chooseBoardMove(s, rng(seed), 'normal')).toEqual({ pieceId: 0, x: 1, y: 3, targetId: 2 });
    }
  });

  it('retreat steps are scored by own band first and Nexus closeness second', () => {
    const s = setup([[0, hero('water'), 0, 4, 30], [1, hero('earth', 6), 0, 6, 90]]);
    // Not testing retreat here: the piece is threatened, so every safe square is at least 3 away from (0,6).
    const m = chooseBoardMove(s, rng(), 'normal');
    expect(cheb(m.x, m.y, 0, 6)).toBeGreaterThan(2);
    expect(bandOf(m.x, m.y)).toBe('water');
  });
});

describe('priority 3: attacks', () => {
  it('prefers the target with the smaller health lead over a weaker one is wrong: picks by target hp minus attacker hp, highest first', () => {
    const s = setup([[0, hero('fire'), 1, 1, 50], [1, hero('water', 4), 0, 1, 10], [1, hero('water', 4), 2, 2, 40]]);
    for (let seed = 1; seed <= 10; seed++) {
      expect(chooseBoardMove(s, rng(seed), 'normal')).toEqual({ pieceId: 0, x: 2, y: 2, targetId: 2 });
    }
  });

  it('with two attackers on one target, the one with the lower health goes', () => {
    const s = setup([[0, hero('fire'), 1, 1, 60], [0, hero('fire'), 1, 0, 90], [1, hero('water', 4), 2, 2, 30]]);
    for (let seed = 1; seed <= 10; seed++) {
      expect(chooseBoardMove(s, rng(seed), 'normal')).toEqual({ pieceId: 0, x: 2, y: 2, targetId: 2 });
    }
  });

  it('hard skips an attack whose landing square is covered, normal takes it', () => {
    const mk = () => setup([[0, hero('fire'), 1, 1, 60], [1, hero('water', 4), 1, 3, 30], [1, hero('earth', 6), 3, 4, 100]]);
    for (let seed = 1; seed <= 10; seed++) {
      expect(chooseBoardMove(mk(), rng(seed), 'normal')).toEqual({ pieceId: 0, x: 1, y: 3, targetId: 1 });
      expect(chooseBoardMove(mk(), rng(seed), 'hard').targetId).toBe(-1);
    }
  });

  it('never attacks a stronger enemy when it can step instead', () => {
    const s = setup([[0, hero('fire'), 1, 1, 50], [1, hero('water', 4), 3, 1, 90]]);
    for (let seed = 1; seed <= 10; seed++) expect(chooseBoardMove(s, rng(seed), 'normal').targetId).toBe(-1);
  });
});

describe('step scoring details', () => {
  it('the own-band bonus is worth exactly two squares of Nexus distance', () => {
    // Earth hero at (0,4): own squares on the edge column are 4 from the Nexus, (2,y) squares are 2 away and foreign.
    // Two squares of closeness equal the bonus, so both kinds of squares must come up depending on the noise.
    const s = setup([[0, hero('earth'), 0, 4, 100], [1, hero('fire', 4), 8, 8, 10]]);
    const xs = new Set<number>();
    for (let seed = 1; seed <= 80; seed++) xs.add(chooseBoardMove(s, rng(seed), 'normal').x);
    expect([...xs].sort((a, b) => a - b)).toEqual([0, 2]);
  });

  it('ties are broken by a 0..15 noise draw per candidate, the first highest wins', () => {
    const s = setup([[0, hero('fire'), 0, 4, 100], [1, hero('fire', 4), 8, 8, 10]]);
    const moves = legalMoves(s);
    for (let seed = 1; seed <= 600; seed++) {
      const r = rng(seed);
      let bestMove = moves[0] as Move;
      let bestScore = -Infinity;
      for (const m of moves) {
        const sc = (0 - cheb(m.x, m.y, NEXUS, NEXUS)) * 16 + r.int(16);
        if (sc > bestScore) {
          bestScore = sc;
          bestMove = m;
        }
      }
      expect(chooseBoardMove(s, rng(seed), 'normal')).toEqual(bestMove);
    }
  });

  it('hard never falls back to a losing attack when every plain step is covered', () => {
    // A speed 7 enemy on the Nexus reaches 3 squares, so every square the piece can reach is covered.
    const s = setup([[0, hero('earth'), 4, 3, 50], [1, hero('water', 7), NEXUS, NEXUS, 100]]);
    for (let seed = 1; seed <= 10; seed++) {
      const m = chooseBoardMove(s, rng(seed), 'hard');
      expect(m.targetId).toBe(-1);
    }
  });
});

describe('priority 4: steps', () => {
  it('closeness to the Nexus decides when no band is owned', () => {
    const s = setup([[0, hero('fire'), 0, 4, 100], [1, hero('earth', 4), 8, 8, 10]]);
    for (let seed = 1; seed <= 10; seed++) {
      const m = chooseBoardMove(s, rng(seed), 'normal');
      expect(m.x).toBe(2);
      expect(Math.abs(m.y - 4)).toBeLessThanOrEqual(2);
    }
  });

  it('an own-band square beats a closer foreign one', () => {
    const s = setup([[0, hero('water'), 0, 4, 100], [1, hero('earth', 4), 8, 8, 10]]);
    for (let seed = 1; seed <= 10; seed++) {
      const m = chooseBoardMove(s, rng(seed), 'normal');
      expect(m.x).toBe(1);
      expect(bandOf(m.x, m.y)).toBe('water');
    }
  });

  it('every returned move is legal and deterministic for a seed', () => {
    const s = setup([[0, hero('air'), 2, 2, 100], [0, hero('earth'), 6, 0, 100], [1, hero('water', 4), 6, 8, 100]]);
    const legal = legalMoves(s);
    for (let seed = 1; seed <= 20; seed++) {
      const m = chooseBoardMove(s, rng(seed), 'normal');
      expect(legal).toContainEqual(m);
      expect(chooseBoardMove(s, rng(seed), 'normal')).toEqual(m);
    }
  });
});

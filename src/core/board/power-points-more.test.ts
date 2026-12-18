import { describe, expect, it } from 'vitest';

import type { BoardElement, BoardState, Piece, Side } from './board';
import {
  HEAL_PERCENT,
  POWER_POINT_COUNT,
  applyTurnStartPerks,
  enablePowerPoints,
  heldPoints,
  holdsAllPoints,
  mirrorSquare,
  perkOf,
  powerPointAt,
  powerPointsFor,
  type PowerPoint,
} from './power-points';

function pc(id: number, side: Side, x: number, y: number, hp: number, maxHealth = 100, element: BoardElement = 'fire'): Piece {
  return { id, hero: { id: `h${String(id)}`, element, maxHealth, speed: 6 }, side, hp, x, y };
}

describe('constants and perks', () => {
  it('exports the documented constants', () => {
    expect(POWER_POINT_COUNT).toBe(6);
    expect(HEAL_PERCENT).toBe(10);
  });

  it('perkOf is exact per element', () => {
    expect(perkOf('fire')).toEqual({ kind: 'reach', bonus: 1 });
    expect(perkOf('air')).toEqual({ kind: 'reach', bonus: 1 });
    expect(perkOf('water')).toEqual({ kind: 'heal', percent: 10 });
    expect(perkOf('earth')).toEqual({ kind: 'heal', percent: 10 });
  });

  it('mirrorSquare is the point reflection through the centre', () => {
    expect(mirrorSquare(0, 0)).toEqual([8, 8]);
    expect(mirrorSquare(7, 3)).toEqual([1, 5]);
    expect(mirrorSquare(4, 4)).toEqual([4, 4]);
    expect(mirrorSquare(8, 0)).toEqual([0, 8]);
  });
});

describe('powerPointsFor layout', () => {
  it('lists pair by pair (point, mirror) on rings 1, 2, 3 with water, air, fire elements', () => {
    for (let seed = 0; seed < 40; seed++) {
      const pts = powerPointsFor(seed);
      expect(pts).toHaveLength(6);
      const rings = [1, 2, 3];
      const elements = ['water', 'air', 'fire'];
      rings.forEach((r, i) => {
        const p = pts[i * 2] as PowerPoint;
        const q = pts[i * 2 + 1] as PowerPoint;
        expect(Math.min(p.x, p.y, 8 - p.x, 8 - p.y)).toBe(r);
        expect(Math.min(q.x, q.y, 8 - q.x, 8 - q.y)).toBe(r);
        expect([q.x, q.y]).toEqual(mirrorSquare(p.x, p.y));
        expect(p.element).toBe(elements[i]);
        expect(q.element).toBe(elements[i]);
      });
    }
  });

  it('pins the layout of two seeds', () => {
    expect(powerPointsFor(1)).toEqual([
      { x: 7, y: 3, element: 'water' },
      { x: 1, y: 5, element: 'water' },
      { x: 4, y: 6, element: 'air' },
      { x: 4, y: 2, element: 'air' },
      { x: 4, y: 3, element: 'fire' },
      { x: 4, y: 5, element: 'fire' },
    ]);
    expect(powerPointsFor(7)).toEqual([
      { x: 2, y: 1, element: 'water' },
      { x: 6, y: 7, element: 'water' },
      { x: 5, y: 2, element: 'air' },
      { x: 3, y: 6, element: 'air' },
      { x: 5, y: 3, element: 'fire' },
      { x: 3, y: 5, element: 'fire' },
    ]);
  });

  it('uses every ring square across seeds (the draw spans the ring)', () => {
    const ring1 = new Set<string>();
    for (let seed = 0; seed < 300; seed++) {
      const p = powerPointsFor(seed)[0] as PowerPoint;
      ring1.add(`${String(p.x)},${String(p.y)}`);
    }
    expect(ring1.size).toBeGreaterThan(20);
  });
});

describe('powerPointAt and heldPoints', () => {
  const pts: PowerPoint[] = [
    { x: 1, y: 2, element: 'water' },
    { x: 2, y: 1, element: 'air' },
    { x: 3, y: 3, element: 'fire' },
  ];

  it('powerPointAt matches both coordinates', () => {
    expect(powerPointAt(pts, 1, 2)).toBe(pts[0]);
    expect(powerPointAt(pts, 2, 1)).toBe(pts[1]);
    expect(powerPointAt(pts, 1, 1)).toBeUndefined();
    expect(powerPointAt(pts, 2, 2)).toBeUndefined();
    expect(powerPointAt(pts, 3, 2)).toBeUndefined();
    expect(powerPointAt([], 1, 2)).toBeUndefined();
  });

  it('heldPoints counts only living pieces of that side on the exact square', () => {
    const pieces = [pc(0, 0, 1, 2, 10), pc(1, 1, 2, 1, 10), pc(2, 0, 3, 3, 0), pc(3, 0, 3, 4, 10), pc(4, 0, 4, 3, 10)];
    expect(heldPoints(pts, pieces, 0)).toEqual([pts[0]]);
    expect(heldPoints(pts, pieces, 1)).toEqual([pts[1]]);
    expect(heldPoints(pts, [], 0)).toEqual([]);
  });

  it('a piece with 1 hp still holds', () => {
    expect(heldPoints(pts, [pc(0, 1, 3, 3, 1)], 1)).toEqual([pts[2]]);
  });
});

describe('holdsAllPoints', () => {
  const six = powerPointsFor(4);
  const all = (side: Side): Piece[] => six.map((p, i) => pc(i, side, p.x, p.y, 50));

  it('needs all six held by one side', () => {
    expect(holdsAllPoints(six, all(0), 0)).toBe(true);
    expect(holdsAllPoints(six, all(0), 1)).toBe(false);
    expect(holdsAllPoints(six, all(1), 1)).toBe(true);
  });

  it('a split hold or a fallen holder does not count', () => {
    const split = all(0);
    split[5] = pc(5, 1, (six[5] as PowerPoint).x, (six[5] as PowerPoint).y, 50);
    expect(holdsAllPoints(six, split, 0)).toBe(false);
    const dead = all(0);
    (dead[2] as Piece).hp = 0;
    expect(holdsAllPoints(six, dead, 0)).toBe(false);
  });

  it('a list that is not six long never wins, even when fully held', () => {
    const five = six.slice(0, 5);
    expect(holdsAllPoints(five, all(0), 0)).toBe(false);
    const seven = [...six, { x: 0, y: 0, element: 'earth' as const }];
    expect(holdsAllPoints(seven, [...all(0), pc(9, 0, 0, 0, 5)], 0)).toBe(false);
    expect(holdsAllPoints([], [], 0)).toBe(false);
  });
});

describe('applyTurnStartPerks numbers', () => {
  it('heals by an integer floor of 10 percent of max health', () => {
    const pts: PowerPoint[] = [{ x: 1, y: 1, element: 'water' }];
    const p = pc(0, 0, 1, 1, 10, 95);
    expect(applyTurnStartPerks(pts, [p], 0)).toBe(0);
    expect(p.hp).toBe(19);
  });

  it('caps at max health exactly', () => {
    const pts: PowerPoint[] = [{ x: 1, y: 1, element: 'earth' }];
    const p = pc(0, 0, 1, 1, 95, 100);
    applyTurnStartPerks(pts, [p], 0);
    expect(p.hp).toBe(100);
    const q = pc(1, 0, 1, 1, 90, 100);
    applyTurnStartPerks(pts, [q], 0);
    expect(q.hp).toBe(100);
    const r = pc(2, 0, 1, 1, 89, 100);
    applyTurnStartPerks(pts, [r], 0);
    expect(r.hp).toBe(99);
  });

  it('heals only the holder of that side, not an enemy or a bystander', () => {
    const pts: PowerPoint[] = [{ x: 1, y: 1, element: 'water' }];
    const mine = pc(0, 0, 1, 1, 10);
    const enemy = pc(1, 1, 1, 1, 10);
    const other = pc(2, 0, 2, 2, 10);
    applyTurnStartPerks(pts, [enemy, mine, other], 0);
    expect(mine.hp).toBe(20);
    expect(enemy.hp).toBe(10);
    expect(other.hp).toBe(10);
  });

  it('a mixed hold heals and adds reach in one call', () => {
    const pts: PowerPoint[] = [
      { x: 1, y: 1, element: 'water' },
      { x: 2, y: 2, element: 'air' },
      { x: 3, y: 3, element: 'fire' },
      { x: 4, y: 4, element: 'earth' },
    ];
    const ps = [pc(0, 0, 1, 1, 10), pc(1, 0, 2, 2, 10), pc(2, 0, 3, 3, 10), pc(3, 0, 4, 4, 10, 50)];
    expect(applyTurnStartPerks(pts, ps, 0)).toBe(2);
    expect(ps.map((p) => p.hp)).toEqual([20, 10, 10, 15]);
  });

  it('no held point gives nothing', () => {
    expect(applyTurnStartPerks([{ x: 1, y: 1, element: 'water' }], [pc(0, 0, 5, 5, 10)], 0)).toBe(0);
    expect(applyTurnStartPerks([], [], 1)).toBe(0);
  });
});

describe('survivor kills', () => {
  it('seven points with six held is still not a win', () => {
    const six = powerPointsFor(4);
    const seven = [...six, { x: 0, y: 0, element: 'earth' as const }];
    const pieces = six.map((p, i) => pc(i, 0, p.x, p.y, 50));
    expect(holdsAllPoints(six, pieces, 0)).toBe(true);
    expect(holdsAllPoints(seven, pieces, 0)).toBe(false);
  });

  it('a fallen piece stacked on the square does not soak up the heal', () => {
    const pts: PowerPoint[] = [{ x: 1, y: 1, element: 'water' }];
    const dead = pc(0, 0, 1, 1, 0);
    const alive = pc(1, 0, 1, 1, 10);
    applyTurnStartPerks(pts, [dead, alive], 0);
    expect(dead.hp).toBe(0);
    expect(alive.hp).toBe(20);
  });
});

describe('enablePowerPoints', () => {
  it('installs a hook that reads the live pieces and zeroes the reach bonus', () => {
    const p = pc(0, 1, 2, 2, 40);
    const s: BoardState = { pieces: [p], turn: 0, round: 1, hold: [0, 0], winner: -1, endedBy: null };
    const pts: PowerPoint[] = [{ x: 2, y: 2, element: 'fire' }];
    enablePowerPoints(s, pts);
    expect(s.reachBonus).toEqual([0, 0]);
    expect(s.turnStart?.(1)).toBe(1);
    expect(s.turnStart?.(0)).toBe(0);
    p.x = 3;
    expect(s.turnStart?.(1)).toBe(0);
  });
});

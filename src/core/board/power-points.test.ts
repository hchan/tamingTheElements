import { describe, expect, it } from 'vitest';

import { BOARD_SIZE, NEXUS, ringOf } from './board';
import type { BoardElement, Piece, Side } from './board';
import { newBoard, applyMove, legalMoves, reachOf, type Move } from './board';
import { POWER_POINT_COUNT, applyTurnStartPerks, enablePowerPoints, heldPoints, holdsAllPoints, mirrorSquare, perkOf, powerPointAt, powerPointsFor } from './power-points';

function piece(id: number, side: Side, x: number, y: number): Piece {
  return { id, hero: { id: 'h', element: 'fire', maxHealth: 100, speed: 6 }, side, hp: 100, x, y };
}

describe('power points', () => {
  it('always has 6 distinct points', () => {
    for (let seed = 0; seed < 200; seed++) {
      const pts = powerPointsFor(seed);
      expect(pts).toHaveLength(POWER_POINT_COUNT);
      expect(new Set(pts.map((p) => `${String(p.x)},${String(p.y)}`)).size).toBe(6);
    }
  });

  it('is mirror symmetric', () => {
    for (let seed = 0; seed < 50; seed++) {
      const pts = powerPointsFor(seed);
      for (const p of pts) {
        const [mx, my] = mirrorSquare(p.x, p.y);
        expect(powerPointAt(pts, mx, my)?.element).toBe(p.element);
      }
    }
  });

  it('same seed gives the same layout, and seeds differ', () => {
    expect(powerPointsFor(7)).toEqual(powerPointsFor(7));
    const layouts = new Set(Array.from({ length: 30 }, (_, s) => JSON.stringify(powerPointsFor(s))));
    expect(layouts.size).toBeGreaterThan(1);
  });

  it('perk lookup per element is a reach or heal, never a fight modifier', () => {
    const els: BoardElement[] = ['fire', 'water', 'air', 'earth'];
    for (const e of els) expect(['reach', 'heal']).toContain(perkOf(e).kind);
    expect(perkOf('fire')).toEqual({ kind: 'reach', bonus: 1 });
    expect(perkOf('water')).toEqual({ kind: 'heal', percent: 10 });
  });

  it('holding all six wins, five does not', () => {
    const pts = powerPointsFor(3);
    const all = pts.map((p, i) => piece(i, 0, p.x, p.y));
    expect(holdsAllPoints(pts, all, 0)).toBe(true);
    expect(holdsAllPoints(pts, all, 1)).toBe(false);
    const five = all.slice(0, 5);
    expect(heldPoints(pts, five, 0)).toHaveLength(5);
    expect(holdsAllPoints(pts, five, 0)).toBe(false);
    const last = pts[5] as { x: number; y: number };
    expect(holdsAllPoints(pts, [...five, piece(9, 1, last.x, last.y)], 0)).toBe(false);
  });

  it('points land on legal squares (property)', () => {
    for (let seed = 0; seed < 500; seed++) {
      for (const p of powerPointsFor(seed * 7919)) {
        expect(Number.isInteger(p.x) && Number.isInteger(p.y)).toBe(true);
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThan(BOARD_SIZE);
        expect(p.y).toBeLessThan(BOARD_SIZE);
        expect(ringOf(p.x, p.y)).toBeGreaterThan(0);
        expect(ringOf(p.x, p.y)).toBeLessThan(ringOf(NEXUS, NEXUS));
      }
    }
  });
});

describe('applyTurnStartPerks', () => {
  const pt = (x: number, y: number, element: BoardElement) => ({ x, y, element });

  it('heals held pieces only, and stops at max', () => {
    const pts = [pt(1, 1, 'water'), pt(2, 2, 'earth'), pt(3, 3, 'water')];
    const mine = piece(1, 0, 1, 1);
    mine.hp = 50;
    const nearMax = piece(2, 0, 2, 2);
    nearMax.hp = 95;
    const enemy = piece(3, 1, 3, 3);
    enemy.hp = 50;
    const bystander = piece(4, 0, 5, 5);
    bystander.hp = 50;
    expect(applyTurnStartPerks(pts, [mine, nearMax, enemy, bystander], 0)).toBe(0);
    expect([mine.hp, nearMax.hp, enemy.hp, bystander.hp]).toEqual([60, 100, 50, 50]);
  });

  it('gives fallen pieces nothing', () => {
    const dead = piece(1, 0, 1, 1);
    dead.hp = 0;
    expect(applyTurnStartPerks([pt(1, 1, 'water'), pt(2, 2, 'fire')], [dead], 0)).toBe(0);
    expect(dead.hp).toBe(0);
  });

  it('two held fire points give reach +2, air adds one more', () => {
    const pts = [pt(1, 1, 'fire'), pt(2, 2, 'fire'), pt(3, 3, 'air')];
    const two = [piece(1, 0, 1, 1), piece(2, 0, 2, 2)];
    expect(applyTurnStartPerks(pts, two, 0)).toBe(2);
    expect(applyTurnStartPerks(pts, [...two, piece(3, 0, 3, 3)], 0)).toBe(3);
  });

  it('same input gives the same output', () => {
    const run = () => {
      const first = piece(1, 0, 1, 1);
      first.hp = 33;
      const reach = applyTurnStartPerks([pt(1, 1, 'earth'), pt(2, 2, 'air')], [first, piece(2, 0, 2, 2)], 0);
      return [reach, first.hp];
    };
    expect(run()).toEqual(run());
    expect(run()).toEqual([1, 43]);
  });
});

describe('power points wired into the board turn change', () => {
  const setup = (on: boolean) => {
    const s = newBoard(3);
    const side1 = s.pieces.filter((p) => p.side === 1);
    const healer = side1[0] as Piece;
    const flier = side1[1] as Piece;
    healer.x = 4; healer.y = 5; healer.hp = 50;
    flier.x = 2; flier.y = 6;
    const pts = [{ x: 4, y: 5, element: 'water' as const }, { x: 2, y: 6, element: 'fire' as const }];
    if (on) enablePowerPoints(s, pts);
    const m = legalMoves(s).find((l) => l.targetId === -1) as Move;
    applyMove(s, m);
    return { s, healer, flier };
  };

  it('flag off: no perk on the turn change', () => {
    const { s, healer } = setup(false);
    expect(s.turn).toBe(1);
    expect(healer.hp).toBe(50);
    expect(s.reachBonus).toBeUndefined();
  });

  it('flag on: the side starting its turn heals in place and gets +1 reach', () => {
    const { s, healer, flier } = setup(true);
    expect(s.turn).toBe(1);
    expect(healer.hp).toBe(50 + Math.floor(healer.hero.maxHealth / 10));
    expect(s.reachBonus).toEqual([0, 1]);
    const maxStep = Math.max(...legalMoves(s).filter((l) => l.pieceId === flier.id).map((l) => Math.max(Math.abs(l.x - flier.x), Math.abs(l.y - flier.y))));
    expect(maxStep).toBe(reachOf(flier.hero.speed) + 1);
  });
});

import type { RenderCharacter } from '@core/index';
import { describe, expect, it } from 'vitest';
import { makePaint } from './cc-view-painters-testkit';
import { visitHero } from './cc-view-painters';

/** The speed lines of a knocked-back hero trail behind the way it really travels, through the real frame path. */

const W = 80;
const H = 160;
const still = (): number => 1;

/** A hero at (400, 300) that moved (dx, dy) on the last tick. */
const hero = (dx: number, dy: number): RenderCharacter =>
  ({ id: 0, team: 0, sprite: '', flags: 0, x: 400, y: 300, px: 400 - dx, py: 300 - dy, w: W, h: H, element: 'void' }) as unknown as RenderCharacter;

interface Line { x1: number; y1: number; x2: number; y2: number }

/** A fight with one knocked-back hero; `foeX` sets where the other team stands. */
function fight(foeX: number, reducedMotion = false) {
  const { s, arena } = makePaint({
    arcade: { stunLeft: () => 0, rootLeft: () => 0, rootImmuneLeft: () => 0, mireLeft: () => 0, kbSpeed: () => 12, wallBounced: () => false },
  });
  s.teamX[1] = foeX;
  s.teamSeen[1] = 1;
  s.reducedNow = reducedMotion;
  const frame = (dx: number, dy: number, tick: number): Line[] => {
    s.tick = s.fracTick = tick;
    s.usedParts = s.usedSegs = s.nRows = 0;
    const calls = arena.gfx[0]?.calls;
    if (calls) calls.length = 0;
    visitHero(s, hero(dx, dy), still, still);
    return (arena.gfx[0]?.calls ?? []).map((c) => {
      const [x1, y1, x2, y2] = c.args as [number, number, number, number];
      return { x1, y1, x2, y2 };
    });
  };
  return { s, frame, side: () => s.tracker.state(0).side, centre: () => s.box.x + s.box.w / 2 };
}

const leftOf = (lines: Line[], cx: number): boolean => lines.length === 4 && lines.every((l) => l.x1 < cx && l.x2 < cx && l.y1 === l.y2);
const rightOf = (lines: Line[], cx: number): boolean => lines.length === 4 && lines.every((l) => l.x1 > cx && l.x2 > cx && l.y1 === l.y2);

describe('knocked-back speed lines', () => {
  it('a hero thrown left has them on its right', () => {
    const f = fight(900);
    const lines = f.frame(-12, 0, 5);
    expect(rightOf(lines, f.centre())).toBe(true);
    expect(f.side()).toBe(-1);
    // The far end of each line is the one further from the hero.
    expect(lines.every((l) => l.x2 > l.x1)).toBe(true);
  });

  it('a hero thrown right has them on its left, even with the foe on its right', () => {
    const f = fight(900);
    const lines = f.frame(12, 0, 5);
    expect(leftOf(lines, f.centre())).toBe(true);
    expect(f.side()).toBe(1);
  });

  it('they follow a wall bounce and keep their side while the hero is held still', () => {
    const f = fight(100);
    expect(leftOf(f.frame(12, 0, 5), f.centre())).toBe(true);
    expect(rightOf(f.frame(-6, 0, 6), f.centre())).toBe(true);
    expect(rightOf(f.frame(0, 0, 7), f.centre())).toBe(true);
    expect(f.side()).toBe(-1);
  });

  it('a diagonal throw counts as sideways', () => {
    const f = fight(900);
    expect(rightOf(f.frame(-9, -9, 5), f.centre())).toBe(true);
  });

  it('a throw that is mostly upward trails upright lines below the feet', () => {
    const f = fight(900);
    const lines = f.frame(-2, -12, 5);
    const feet = f.s.box.y + f.s.box.h;
    expect(lines).toHaveLength(4);
    for (const l of lines) {
      expect(l.x1).toBe(l.x2);
      expect(l.y2).toBeGreaterThan(feet);
      expect(l.y2).toBeGreaterThan(l.y1);
    }
  });

  it('a throw that is mostly downward trails upright lines above the head', () => {
    const f = fight(900);
    const lines = f.frame(0, 12, 5);
    expect(lines).toHaveLength(4);
    for (const l of lines) {
      expect(l.x1).toBe(l.x2);
      expect(l.y2).toBeLessThan(f.s.box.y);
      expect(l.y2).toBeLessThan(l.y1);
    }
  });

  it('turning sideways again after an upward throw lays the lines flat', () => {
    const f = fight(900);
    f.frame(0, -12, 5);
    expect(rightOf(f.frame(-12, -1, 6), f.centre())).toBe(true);
  });

  it('Reduce motion keeps the lines still and still behind the throw', () => {
    const f = fight(900, true);
    const a = f.frame(-12, 0, 5);
    const b = f.frame(-12, 0, 30);
    expect(rightOf(a, f.centre())).toBe(true);
    expect(b).toEqual(a);
  });
});

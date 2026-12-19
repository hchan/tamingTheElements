import { describe, expect, it } from 'vitest';
import { TrapKind } from '../../data/arcade';
import type { Aabb } from '../../math/aabb';
import { Cmd } from '../../sim/commands';
import type { TrapView } from '../agent';
import { AI_EASY, AI_HARD, AI_NORMAL, RUSHDOWN, TURTLE, ZONER } from './arcade-ai-knobs';
import {
  TRAP_CORNER,
  TRAP_NONE,
  TRAP_ROOT,
  TRAP_ZONE,
  centreDist,
  foeInOwnPuddle,
  stepX,
  stepY,
  trapDashable,
  trapNudge,
  trapOnStep,
  trapReason,
  trapSpotFree,
  trapToDouse,
} from './arcade-ai-trap';

const pf: Aabb = { x: 0, y: 0, w: 1000, h: 600 };
const box = (x: number, y: number): Aabb => ({ x, y, w: 40, h: 40 });
const trap = (x: number, y: number, o: Partial<TrapView> = {}): TrapView => ({ kind: TrapKind.fireBomb, x, y, own: false, armIn: 0, left: 100, ...o });

describe('centreDist', () => {
  it('is the larger axis offset between centres, either axis, either sign', () => {
    expect(centreDist(box(0, 0), box(100, 30))).toBe(100);
    expect(centreDist(box(0, 0), box(10, 200))).toBe(200);
    expect(centreDist(box(100, 300), box(0, 280))).toBe(100);
    expect(centreDist(box(100, 300), box(90, 100))).toBe(200);
    expect(centreDist(box(5, 5), { x: 5, y: 5, w: 100, h: 20 })).toBe(30);
  });
});

describe('trapReason', () => {
  const at = (dist: number, selfX = 400): [Aabb, Aabb] => [box(selfX, 200), box(selfX + dist, 200)];
  it('is none below the minimum distance even in a corner, a corner at the minimum', () => {
    const [s95, o95] = at(95, 50);
    expect(trapReason(AI_HARD, ZONER, s95, o95, 95, 200, 5, pf)).toBe(TRAP_NONE);
    const [s96, o96] = at(96, 50);
    expect(trapReason(AI_NORMAL, ZONER, s96, o96, 96, 200, 0, pf)).toBe(TRAP_CORNER);
  });
  it('roots only for Hard, only while rooted, up to 200 px', () => {
    const [s, o] = at(200);
    expect(trapReason(AI_HARD, RUSHDOWN, s, o, 200, 0, 1, pf)).toBe(TRAP_ROOT);
    expect(trapReason(AI_NORMAL, RUSHDOWN, s, o, 200, 0, 1, pf)).toBe(TRAP_NONE);
    expect(trapReason(AI_HARD, RUSHDOWN, s, o, 200, 0, 0, pf)).toBe(TRAP_NONE);
    const [s2, o2] = at(201);
    expect(trapReason(AI_HARD, RUSHDOWN, s2, o2, 201, 0, 9, pf)).toBe(TRAP_NONE);
  });
  it('zones inside each style band, closing in only', () => {
    const z = (style: 0 | 1 | 2, d: number, prev: number) => {
      const [s, o] = at(d);
      return trapReason(AI_NORMAL, style, s, o, d, prev, 0, pf);
    };
    expect(z(RUSHDOWN, 160, 161)).toBe(TRAP_ZONE);
    expect(z(RUSHDOWN, 220, 221)).toBe(TRAP_ZONE);
    expect(z(RUSHDOWN, 159, 200)).toBe(TRAP_NONE);
    expect(z(RUSHDOWN, 221, 300)).toBe(TRAP_NONE);
    expect(z(RUSHDOWN, 180, 180)).toBe(TRAP_NONE);
    expect(z(RUSHDOWN, 180, 179)).toBe(TRAP_NONE);
    expect(z(ZONER, 240, 241)).toBe(TRAP_ZONE);
    expect(z(ZONER, 360, 361)).toBe(TRAP_ZONE);
    expect(z(ZONER, 239, 300)).toBe(TRAP_NONE);
    expect(z(ZONER, 361, 400)).toBe(TRAP_NONE);
    expect(z(TURTLE, 160, 161)).toBe(TRAP_ZONE);
    expect(z(TURTLE, 300, 301)).toBe(TRAP_ZONE);
    expect(z(TURTLE, 301, 400)).toBe(TRAP_NONE);
    expect(z(TURTLE, 159, 400)).toBe(TRAP_NONE);
  });
  it('corners with the foe on the open side, back within 120 px of the wall, foe within 360 px', () => {
    const c = (selfX: number, d: number, right = true) =>
      right
        ? trapReason(AI_NORMAL, RUSHDOWN, box(selfX, 200), box(selfX + d, 200), d, 0, 0, pf)
        : trapReason(AI_NORMAL, RUSHDOWN, box(selfX, 200), box(selfX - d, 200), d, 0, 0, pf);
    expect(c(120, 360)).toBe(TRAP_CORNER);
    expect(c(121, 300)).toBe(TRAP_NONE);
    expect(c(120, 361)).toBe(TRAP_NONE);
    expect(c(0, 100)).toBe(TRAP_CORNER);
    // Mirror: foe on the left, own back is the right wall (self right edge at 880 -> back 120).
    expect(c(840, 200, false)).toBe(TRAP_CORNER);
    expect(c(839, 200, false)).toBe(TRAP_NONE);
    // The foe's centre equal to ours counts as right.
    expect(trapReason(AI_NORMAL, RUSHDOWN, box(50, 200), box(50, 300), 100, 0, 0, pf)).toBe(TRAP_CORNER);
    // Foe on the left with our back to the LEFT wall is not cornered.
    expect(c(50, 150, false)).toBe(TRAP_NONE);
  });
  it('uses the playfield origin for the corner', () => {
    const p: Aabb = { x: 100, y: 0, w: 1000, h: 600 };
    expect(trapReason(AI_NORMAL, RUSHDOWN, box(220, 200), box(320, 200), 100, 0, 0, p)).toBe(TRAP_CORNER);
    expect(trapReason(AI_NORMAL, RUSHDOWN, box(221, 200), box(321, 200), 100, 0, 0, p)).toBe(TRAP_NONE);
  });
});

describe('stepX and stepY', () => {
  it('are +-12 per held bit and cancel when opposed', () => {
    expect(stepX(Cmd.right)).toBe(12);
    expect(stepX(Cmd.left)).toBe(-12);
    expect(stepX(Cmd.left | Cmd.right)).toBe(0);
    expect(stepX(Cmd.up | Cmd.down)).toBe(0);
    expect(stepY(Cmd.down)).toBe(12);
    expect(stepY(Cmd.up)).toBe(-12);
    expect(stepY(Cmd.up | Cmd.down)).toBe(0);
    expect(stepY(Cmd.left | Cmd.right)).toBe(0);
  });
});

describe('foeInOwnPuddle', () => {
  const foe = box(200, 200);
  it('needs an own, armed puddle whose trigger square the foe overlaps', () => {
    expect(foeInOwnPuddle(foe, [trap(200, 200, { own: true, kind: TrapKind.puddle })])).toBe(true);
    expect(foeInOwnPuddle(foe, [trap(200, 200, { own: false, kind: TrapKind.puddle })])).toBe(false);
    expect(foeInOwnPuddle(foe, [trap(200, 200, { own: true, kind: TrapKind.puddle, armIn: 1 })])).toBe(false);
    expect(foeInOwnPuddle(foe, [trap(200, 200, { own: true, kind: TrapKind.spike })])).toBe(false);
    expect(foeInOwnPuddle(foe, [])).toBe(false);
  });
  it('trigger square edges: 24 px past the 56 px box, exclusive', () => {
    const p = (x: number, y = 200) => foeInOwnPuddle(foe, [trap(x, y, { own: true, kind: TrapKind.puddle })]);
    expect(p(200 + 63)).toBe(true);
    expect(p(200 + 64)).toBe(false);
    expect(p(200 - 80)).toBe(false);
    expect(p(200 - 79)).toBe(true);
    expect(p(200, 200 + 64)).toBe(false);
    expect(p(200, 200 + 63)).toBe(true);
    expect(p(200, 200 - 80)).toBe(false);
    expect(p(200, 200 - 79)).toBe(true);
  });
});

describe('trapOnStep', () => {
  const t = trap(200, 200);
  it('returns the foe trap a step enters from outside, undefined otherwise', () => {
    expect(trapOnStep(box(136, 200), [t], Cmd.right)).toBe(t);
    expect(trapOnStep(box(136, 200), [t], Cmd.left)).toBeUndefined();
    expect(trapOnStep(box(136, 200), [t], 0)).toBeUndefined();
    expect(trapOnStep(box(136, 200), [t], Cmd.up)).toBeUndefined();
    expect(trapOnStep(box(200, 136), [t], Cmd.down)).toBe(t);
    expect(trapOnStep(box(200, 136), [t], Cmd.right)).toBeUndefined();
    expect(trapOnStep(box(180, 200), [t], Cmd.right)).toBeUndefined();
    expect(trapOnStep(box(136, 136), [t], Cmd.right)).toBeUndefined();
    expect(trapOnStep(box(136, 136), [t], Cmd.right | Cmd.down)).toBe(t);
  });
  it('ignores own traps and foe minions, takes the first match', () => {
    expect(trapOnStep(box(136, 200), [trap(200, 200, { own: true })], Cmd.right)).toBeUndefined();
    expect(trapOnStep(box(136, 200), [trap(200, 200, { kind: TrapKind.minion })], Cmd.right)).toBeUndefined();
    const t2 = trap(200, 210, { kind: TrapKind.spike });
    expect(trapOnStep(box(136, 200), [trap(500, 500), t2, t], Cmd.right)).toBe(t2);
  });
});

describe('trapNudge', () => {
  const t = trap(200, 200);
  it('steps to the nearer side on the other axis', () => {
    expect(trapNudge(box(136, 200), [t], t, Cmd.right, pf)).toBe(Cmd.up);
    expect(trapNudge(box(136, 240), [t], t, Cmd.right, pf)).toBe(Cmd.down);
    expect(trapNudge(box(136, 208), [t], t, Cmd.right, pf)).toBe(Cmd.down);
    expect(trapNudge(box(180, 136), [t], t, Cmd.down, pf)).toBe(Cmd.left);
    expect(trapNudge(box(220, 136), [t], t, Cmd.down, pf)).toBe(Cmd.right);
  });
  it('falls through to the second side when the first leaves the playfield', () => {
    const top: Aabb = { x: 0, y: 200, w: 1000, h: 400 };
    expect(trapNudge(box(136, 200), [t], t, Cmd.right, top)).toBe(Cmd.down);
    const right: Aabb = { x: 0, y: 0, w: 260, h: 600 };
    expect(trapNudge(box(220, 136), [t], t, Cmd.down, right)).toBe(Cmd.left);
  });
  it('keeps the blocked move when the diagonal step is clear, stands still when nothing fits', () => {
    expect(trapNudge(box(124, 200), [t], t, Cmd.right, pf)).toBe(Cmd.right | Cmd.up);
    expect(trapNudge(box(136, 200), [t], t, Cmd.right, box(136, 200))).toBe(0);
  });
  it('rejects a step onto another foe trap', () => {
    const other = trap(136, 115);
    expect(trapNudge(box(136, 200), [t, other], t, Cmd.right, pf)).toBe(Cmd.down);
  });
});

describe('trapDashable', () => {
  it('Normal and Hard dash a bomb or spike that arms in more than 12 ticks', () => {
    expect(trapDashable(AI_NORMAL, trap(0, 0, { armIn: 13 }))).toBe(true);
    expect(trapDashable(AI_HARD, trap(0, 0, { armIn: 13, kind: TrapKind.spike }))).toBe(true);
    expect(trapDashable(AI_NORMAL, trap(0, 0, { armIn: 12 }))).toBe(false);
    expect(trapDashable(AI_EASY, trap(0, 0, { armIn: 30 }))).toBe(false);
    expect(trapDashable(AI_NORMAL, trap(0, 0, { armIn: 30, kind: TrapKind.puddle }))).toBe(false);
    expect(trapDashable(AI_NORMAL, trap(0, 0, { armIn: 30, kind: TrapKind.gust }))).toBe(false);
  });
});

describe('trapSpotFree', () => {
  // self centre (420, 220); foe straight right -> plant at x = 420 + 72 - 28 = 464, y = 220 - 28 = 192.
  const self = box(400, 200);
  const east = box(700, 200);
  it('refuses a spot within 64 px on both axes of another trap', () => {
    expect(trapSpotFree(self, east, [], pf)).toBe(true);
    expect(trapSpotFree(self, east, [trap(464, 192)], pf)).toBe(false);
    expect(trapSpotFree(self, east, [trap(464 + 63, 192 + 63)], pf)).toBe(false);
    expect(trapSpotFree(self, east, [trap(464 - 63, 192 - 63)], pf)).toBe(false);
    expect(trapSpotFree(self, east, [trap(464 + 64, 192)], pf)).toBe(true);
    expect(trapSpotFree(self, east, [trap(464, 192 + 64)], pf)).toBe(true);
    expect(trapSpotFree(self, east, [trap(464 - 64, 192)], pf)).toBe(true);
    expect(trapSpotFree(self, east, [trap(464, 192 - 64)], pf)).toBe(true);
  });
  it('aims west, diagonal and with a 2:1 axis dead zone', () => {
    expect(trapSpotFree(self, box(100, 200), [trap(420 - 72 - 28, 192)], pf)).toBe(false);
    expect(trapSpotFree(self, box(700, 400), [trap(464, 264)], pf)).toBe(false);
    expect(trapSpotFree(self, box(700, 400), [trap(464, 192)], pf)).toBe(true);
    expect(trapSpotFree(self, box(500, 400), [trap(392, 264)], pf)).toBe(false);
    expect(trapSpotFree(self, box(500, 400), [trap(464, 264)], pf)).toBe(true);
    expect(trapSpotFree(self, box(400, 0), [trap(392, 120)], pf)).toBe(false);
  });
  it('clamps the plant spot into the playfield', () => {
    expect(trapSpotFree(self, east, [trap(424, 192)], { x: 0, y: 0, w: 480, h: 600 })).toBe(false);
    expect(trapSpotFree(box(10, 200), box(0, 200), [trap(0, 192)], pf)).toBe(false);
    expect(trapSpotFree(box(400, 0), box(400, 400), [trap(392, 56)], { x: 0, y: 0, w: 1000, h: 112 })).toBe(false);
    expect(trapSpotFree(box(400, 10), box(400, 0), [trap(392, 0)], pf)).toBe(false);
  });
});

describe('trapToDouse', () => {
  const self = box(400, 200);
  const foe = box(700, 200);
  it('is true for a foe puddle or gust nearer than the foe in the same 8-way direction', () => {
    expect(trapToDouse(self, foe, [trap(500, 192, { kind: TrapKind.puddle })])).toBe(true);
    expect(trapToDouse(self, foe, [trap(500, 192, { kind: TrapKind.gust })])).toBe(true);
    expect(trapToDouse(self, foe, [])).toBe(false);
  });
  it('rejects own traps, other kinds, farther or equal range and other directions', () => {
    expect(trapToDouse(self, foe, [trap(500, 192, { kind: TrapKind.puddle, own: true })])).toBe(false);
    expect(trapToDouse(self, foe, [trap(500, 192, { kind: TrapKind.fireBomb })])).toBe(false);
    expect(trapToDouse(self, foe, [trap(500, 192, { kind: TrapKind.spike })])).toBe(false);
    expect(trapToDouse(self, foe, [trap(800, 192, { kind: TrapKind.puddle })])).toBe(false);
    expect(trapToDouse(self, foe, [trap(692, 192, { kind: TrapKind.puddle })])).toBe(false);
    expect(trapToDouse(self, foe, [trap(691, 192, { kind: TrapKind.puddle })])).toBe(true);
    expect(trapToDouse(self, foe, [trap(300, 192, { kind: TrapKind.puddle })])).toBe(false);
    expect(trapToDouse(self, foe, [trap(392, 300, { kind: TrapKind.puddle })])).toBe(false);
  });
  it('matches diagonals and the vertical-only zone', () => {
    expect(trapToDouse(self, box(700, 500), [trap(500, 300, { kind: TrapKind.puddle })])).toBe(true);
    expect(trapToDouse(self, box(700, 500), [trap(500, 192, { kind: TrapKind.puddle })])).toBe(false);
    expect(trapToDouse(self, box(400, 0), [trap(392, 100, { kind: TrapKind.puddle })])).toBe(true);
    expect(trapToDouse(self, box(400, 0), [trap(492, 100, { kind: TrapKind.puddle })])).toBe(false);
    expect(trapToDouse(self, box(100, -100), [trap(300, 100, { kind: TrapKind.gust })])).toBe(true);
    expect(trapToDouse(self, box(100, -100), [trap(500, 100, { kind: TrapKind.gust })])).toBe(false);
    expect(trapToDouse(self, box(700, -100), [trap(392, 292, { kind: TrapKind.puddle })])).toBe(false);
  });
});

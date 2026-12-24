import { describe, expect, it } from 'vitest';
import { TrapKind } from '../../data/arcade';
import { CHIME_OWNER } from '../../data/arcade-traps';
import type { Aabb } from '../../math/aabb';
import { Cmd } from '../../sim/commands';
import type { TrapView } from '../agent';
import { AI_EASY, AI_NORMAL } from './arcade-ai-knobs';
import {
  ARCADE_AI_CHIME_MAX_PX, ARCADE_AI_CHIME_MIN_PX, ARCADE_AI_CHIME_STEP_PX, CHIME_RING2_HALF_PX, chimeEscape, chimePlantWanted,
} from './arcade-chime';

// Chime square top-left (400, 400): centre (428, 428), ring-2 half side 78, so the square spans 350..506 on both axes.
const chime = (ringIn: number | undefined, own = false): TrapView => ({ kind: TrapKind.gust, x: 400, y: 400, own, armIn: 0, left: 50, ...(ringIn !== undefined && { ringIn }) });
const box = (x: number, y: number): Aabb => ({ x, y, w: 80, h: 80 });
const BIG: Aabb = { x: 0, y: 0, w: 3000, h: 3000 };
const esc = (self: Aabb, ringIn: number, pf: Aabb = BIG, level: 0 | 1 | 2 = AI_NORMAL): number | undefined => chimeEscape(level, self, [chime(ringIn)], pf, true);

describe('chime audit 1218at', () => {
  it('pins the constants and the gates (flag, level, own, no ringIn, no overlap)', () => {
    expect([CHIME_RING2_HALF_PX, ARCADE_AI_CHIME_STEP_PX, ARCADE_AI_CHIME_MIN_PX, ARCADE_AI_CHIME_MAX_PX]).toEqual([78, 3, 72, 152]);
    expect(chimeEscape(AI_NORMAL, box(380, 388), [chime(50)], BIG)).toBeDefined(); // default flag is live (SIM_VERSION 176)
    expect(esc(box(380, 388), 50, BIG, AI_EASY)).toBeUndefined();
    expect(chimeEscape(AI_NORMAL, box(380, 388), [chime(50, true)], BIG, true)).toBeUndefined();
    expect(chimeEscape(AI_NORMAL, box(380, 388), [chime(undefined)], BIG, true)).toBeUndefined();
    expect(chimeEscape(AI_NORMAL, box(380, 388), [], BIG, true)).toBeUndefined();
    // an own chime does not stop a later foe chime from being handled
    expect(chimeEscape(AI_NORMAL, box(380, 388), [chime(50, true), chime(50)], BIG, true)).toBe(Cmd.left);
  });

  it('overlap is strict on all four edges of the 350..506 square', () => {
    expect(esc(box(506, 388), 50)).toBeUndefined();
    expect(esc(box(505, 388), 50)).toBeDefined();
    expect(esc(box(270, 388), 50)).toBeUndefined();
    expect(esc(box(271, 388), 50)).toBeDefined();
    expect(esc(box(380, 506), 50)).toBeUndefined();
    expect(esc(box(380, 505), 50)).toBeDefined();
    expect(esc(box(380, 270), 50)).toBeUndefined();
    expect(esc(box(380, 271), 50)).toBeDefined();
  });

  it('takes the shortest exit, ties go right then left then down then up, and reach is inclusive', () => {
    expect(esc(box(380, 388), 50)).toBe(Cmd.left); // left 111 < right 127 < vertical 119? vertical is 119, left is shortest
    expect(esc(box(388, 388), 50)).toBe(Cmd.right); // all four 119: right first
    expect(esc(box(380, 388), 37)).toBe(Cmd.left); // reach 111 = distance
    expect(esc(box(380, 388), 36)).toBe(Cmd.guard); // reach 108 < every exit
    expect(esc(box(380, 380), 50)).toBe(Cmd.left); // up 111, left 111: left is index 1 and wins the tie
  });

  it('skips exits that leave the field and falls back to guard when none fit', () => {
    expect(esc(box(380, 388), 50, { x: 269, y: 0, w: 3000, h: 3000 })).toBe(Cmd.left);
    expect(esc(box(380, 388), 50, { x: 270, y: 0, w: 3000, h: 3000 })).toBe(Cmd.down); // left blocked by 1 px, down 119 next
    expect(esc(box(380, 388), 50, { x: 270, y: 0, w: 3000, h: 586 })).toBe(Cmd.up); // down also blocked
    expect(esc(box(380, 388), 50, { x: 270, y: 270, w: 3000, h: 300 })).toBe(Cmd.right); // up blocked too: right 127
    expect(esc(box(380, 388), 50, { x: 270, y: 270, w: 300, h: 300 })).toBe(Cmd.guard);
  });
});

describe('chimePlantWanted audit 1218at', () => {
  const self = box(0, 0);
  const at = (dx: number, dy: number): Aabb => box(dx, dy);
  const gust = (own: boolean): TrapView => ({ kind: TrapKind.gust, x: 0, y: 0, own, armIn: 0, left: 5 });
  const want = (opp: Aabb, over: { hero?: string; guard?: boolean; traps?: TrapView[]; cf?: boolean; af?: boolean } = {}): boolean =>
    chimePlantWanted('hero' in over ? over.hero : CHIME_OWNER, self, opp, over.guard ?? false, over.traps ?? [], over.cf ?? true, over.af ?? true);

  it('needs both flags, Echo, an unguarded foe, no own gust, and 72..152 px Chebyshev', () => {
    expect(want(at(100, 0))).toBe(true);
    expect(chimePlantWanted(CHIME_OWNER, self, at(100, 0), false, [])).toBe(true); // defaults are live (SIM_VERSION 176)
    expect(want(at(100, 0), { cf: false })).toBe(false);
    expect(want(at(100, 0), { af: false })).toBe(false);
    expect(want(at(100, 0), { hero: 'fiara' })).toBe(false);
    expect(want(at(100, 0), { hero: undefined })).toBe(false);
    expect(want(at(100, 0), { guard: true })).toBe(false);
    expect(want(at(100, 0), { traps: [gust(true)] })).toBe(false);
    expect(want(at(100, 0), { traps: [gust(false)] })).toBe(true);
    expect(want(at(100, 0), { traps: [{ ...gust(true), kind: TrapKind.puddle }] })).toBe(true);
    expect(want(at(72, 0))).toBe(true);
    expect(want(at(71, 0))).toBe(false);
    expect(want(at(152, 0))).toBe(true);
    expect(want(at(153, 0))).toBe(false);
    expect(want(at(0, 152))).toBe(true);
    expect(want(at(0, 153))).toBe(false);
    expect(want(at(-72, 0))).toBe(true);
    expect(want(at(-71, 0))).toBe(false);
    expect(want(at(100, 500))).toBe(false); // Chebyshev: the larger axis counts
    expect(want(at(10, 100))).toBe(true);
  });
});

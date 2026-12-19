import { describe, expect, it } from 'vitest';
import { arcadePlayfield, SUPER_CHORD_TICKS, SUPER_COST } from '../../data/arcade';
import { SNAG_RANGE_PX, SNAG_WIDTH_PX } from '../../data/arcade-traps';
import { quakeRingSide, SUPER_QUAKE_RING_PX, SUPER_SPECS } from '../../data/arcade-supers';
import { Cmd } from '../../sim/commands';
import type { ArcadeView, FighterView, ObservationView, RockView } from '../agent';
import {
  alignStep, ARCADE_AI_PRESS_MIN_PX, ARCADE_AI_ROCK_STEP, ATTACK, avoidChord, boxesOverlap, diagonalLine, hitsRock, MOVE, pressStep,
  rockOnLine, runCornered, slotReady, snagLane, stepOf, superFacing, sweptHits,
} from './arcade-steer';

const PF = arcadePlayfield();

function fighter(x: number, y: number, w = 80, h = 80): FighterView {
  return { id: 0, x, y, w, h, hp: 100, maxHp: 100, flags: 0, alive: true };
}

const rock = (x: number, y: number, w: number, h: number): RockView => ({ x, y, w, h });

/** SUPER_SPECS is indexed by id: 0 burst (beam), 14 nykra (tide), 15 quarrak (quake), 16 hyalia (vortex). */
const BEAM = 0;
const TIDE = 14;
const QUAKE = 15;
const VORTEX = 16;

describe('constants', () => {
  it('MOVE and ATTACK are the four direction bits and the two attack bits', () => {
    expect(MOVE).toBe(Cmd.up | Cmd.down | Cmd.left | Cmd.right);
    expect(ATTACK).toBe(Cmd.primary | Cmd.secondary);
    expect(MOVE & ATTACK).toBe(0);
  });
});

describe('superFacing', () => {
  const me = fighter(100, 300); // centre (140, 340)

  it('a beam (band 160 px, half 80) faces a foe whose box overlaps the band horizontally, either side', () => {
    expect(SUPER_SPECS[BEAM]?.size).toBe(160);
    expect(superFacing(me, fighter(600, 300), BEAM)).toBe(Cmd.right);
    expect(superFacing(me, fighter(600, 400), BEAM)).toBe(Cmd.right); // foe top 400 < 420
    expect(superFacing(me, fighter(600, 420), BEAM)).toBe(0); // top 420 is not < 420
    expect(superFacing(fighter(900, 300), fighter(100, 300), BEAM)).toBe(Cmd.left);
  });

  it('a beam faces up or down when only the vertical band overlaps, and 0 when neither does', () => {
    expect(superFacing(me, fighter(100, 500), BEAM)).toBe(Cmd.down);
    expect(superFacing(fighter(100, 500), fighter(100, 300), BEAM)).toBe(Cmd.up);
    expect(superFacing(me, fighter(600, 600), BEAM)).toBe(0);
  });

  it('an unknown super id falls back to the generic burst beam', () => {
    expect(superFacing(me, fighter(600, 300), 999)).toBe(Cmd.right);
    expect(superFacing(me, fighter(600, 600), 999)).toBe(0);
    // Burst band is 160 px (half 80), not the 200 px of super 1: a foe top at cy + 90 is outside it.
    expect(superFacing(me, fighter(600, 430), 999)).toBe(0);
    expect(superFacing(me, fighter(600, 430), 1)).toBe(Cmd.right);
  });

  it('a tidal wall faces along the dominant axis whatever the offset across', () => {
    expect(superFacing(me, fighter(600, 500), TIDE)).toBe(Cmd.right); // dx 500, dy 200
    expect(superFacing(me, fighter(200, 600), TIDE)).toBe(Cmd.down); // dx 100, dy 260
    expect(superFacing(fighter(200, 600), me, TIDE)).toBe(Cmd.up);
    expect(superFacing(fighter(600, 300), fighter(100, 300), TIDE)).toBe(Cmd.left);
    expect(superFacing(me, fighter(340, 540), TIDE)).toBe(Cmd.right); // dx 240 = dy 240: horizontal on a tie
  });

  it('a vortex (480 px square) faces the nearer axis when the foe box touches the square, else 0', () => {
    expect(SUPER_SPECS[VORTEX]?.size).toBe(480);
    expect(superFacing(me, fighter(300, 300), VORTEX)).toBe(Cmd.right);
    expect(superFacing(me, fighter(379, 300), VORTEX)).toBe(Cmd.right); // left edge 379 < cx + 240 = 380
    expect(superFacing(me, fighter(380, 300), VORTEX)).toBe(0);
    expect(superFacing(me, fighter(140, 100), VORTEX)).toBe(Cmd.up); // bottom 180 > cy - 240 = 100
    expect(superFacing(me, fighter(140, 700), VORTEX)).toBe(0);
    expect(superFacing(fighter(900, 300), fighter(700, 300), VORTEX)).toBe(Cmd.left);
  });

  it('a quake reaches its last ring plus the caster width past a 1x hero', () => {
    const spec = SUPER_SPECS[QUAKE];
    const reach = quakeRingSide(SUPER_QUAKE_RING_PX.length - 1, spec?.scalePm ?? 0, me.w);
    expect(reach).toBeGreaterThanOrEqual(480);
    const half = reach / 2;
    expect(superFacing(me, fighter(140 + half - 1, 300), QUAKE)).toBe(Cmd.right);
    expect(superFacing(me, fighter(140 + half, 300), QUAKE)).toBe(0);
    // A wider caster reaches farther.
    const wide = fighter(100, 300, 160, 80);
    const wideReach = quakeRingSide(SUPER_QUAKE_RING_PX.length - 1, spec?.scalePm ?? 0, wide.w);
    expect(wideReach).toBeGreaterThan(reach);
    expect(superFacing(wide, fighter(180 + wideReach / 2 - 1, 300), QUAKE)).toBe(Cmd.right);
  });
});

describe('diagonalLine', () => {
  it('returns the two bits of the diagonal when both offsets match', () => {
    expect(diagonalLine(fighter(100, 300), fighter(400, 600))).toBe(Cmd.right | Cmd.down);
    expect(diagonalLine(fighter(700, 500), fighter(400, 160))).toBe(Cmd.left | Cmd.up); // offsets 300 and 340: 40 apart
    expect(diagonalLine(fighter(700, 300), fighter(400, 600))).toBe(Cmd.left | Cmd.down);
    expect(diagonalLine(fighter(100, 500), fighter(400, 200))).toBe(Cmd.right | Cmd.up);
  });

  it('is 0 when the offsets differ by more than half the foe height', () => {
    expect(diagonalLine(fighter(700, 500), fighter(400, 159))).toBe(0); // 300 vs 341
    expect(diagonalLine(fighter(100, 300), fighter(400, 400))).toBe(0); // 300 vs 100
  });

  it('is 0 when the centres are within half the foe size on either axis', () => {
    expect(diagonalLine(fighter(100, 300), fighter(100, 600))).toBe(0); // dx 0
    expect(diagonalLine(fighter(100, 300), fighter(140, 600))).toBe(0); // dx 40 = w / 2
    expect(diagonalLine(fighter(100, 300), fighter(400, 300))).toBe(0); // dy 0
    // A tall foe: dx 40 = w / 2 is within the half width although dy 101 is not within half the height.
    expect(diagonalLine(fighter(100, 300), fighter(140, 341, 80, 200))).toBe(0);
  });
});

describe('pressStep', () => {
  const me = fighter(100, 300); // centre (140, 340)

  it('steps along the shared horizontal axis beyond ARCADE_AI_PRESS_MIN_PX', () => {
    expect(pressStep(me, fighter(500, 300), 0)).toBe(Cmd.right);
    expect(pressStep(fighter(500, 300), me, 0)).toBe(Cmd.left);
    expect(pressStep(me, fighter(500, 339), 0)).toBe(Cmd.right); // dy 39 <= h / 2
  });

  it('steps along the shared vertical axis', () => {
    expect(pressStep(me, fighter(100, 600), 0)).toBe(Cmd.down);
    expect(pressStep(fighter(100, 600), me, 0)).toBe(Cmd.up);
  });

  it('does nothing inside the press distance, off both axes, or at exactly the minimum', () => {
    expect(ARCADE_AI_PRESS_MIN_PX).toBe(120);
    expect(pressStep(me, fighter(200, 300), Cmd.left)).toBe(Cmd.left); // dx 100
    expect(pressStep(me, fighter(220, 300), Cmd.left)).toBe(Cmd.left); // dx 120 is not > 120
    expect(pressStep(me, fighter(221, 300), Cmd.left)).toBe(Cmd.right); // dx 121
    expect(pressStep(me, fighter(500, 400), Cmd.up)).toBe(Cmd.up); // dy 100 > 40: no shared axis
  });

  it('replaces the old step and keeps the other bits', () => {
    expect(pressStep(me, fighter(500, 300), Cmd.left)).toBe(Cmd.right);
    expect(pressStep(me, fighter(500, 300), Cmd.dash | Cmd.up | Cmd.left)).toBe(Cmd.dash | Cmd.right);
  });

  it('leaves a shot fired along another direction alone, but joins one along the same direction', () => {
    expect(pressStep(me, fighter(500, 300), Cmd.primary | Cmd.up)).toBe(Cmd.primary | Cmd.up);
    expect(pressStep(me, fighter(500, 300), Cmd.secondary | Cmd.right)).toBe(Cmd.secondary | Cmd.right);
    expect(pressStep(me, fighter(500, 300), Cmd.primary)).toBe(Cmd.primary | Cmd.right); // a still shot may step in
  });
});

describe('slotReady', () => {
  const view = { cooldowns: [0, 5, 0] } as unknown as ObservationView;

  it('is true for an off-cooldown slot that is not the snag slot', () => {
    expect(slotReady(view, 0, 2)).toBe(true);
    expect(slotReady(view, 2, 1)).toBe(true);
  });

  it('is false on cooldown, for the snag slot, and for a slot with no cooldown entry', () => {
    expect(slotReady(view, 1, 2)).toBe(false);
    expect(slotReady(view, 0, 0)).toBe(false);
    expect(slotReady(view, 7, 2)).toBe(false);
  });
});

describe('alignStep', () => {
  const me = fighter(100, 300); // centre (140, 340)

  it('steps along the axis with the smaller offset, towards the foe', () => {
    expect(alignStep(me, fighter(500, 400), 0)).toBe(Cmd.down); // dx 400, dy 100
    expect(alignStep(fighter(500, 400), me, 0)).toBe(Cmd.up);
    expect(alignStep(me, fighter(200, 700), 0)).toBe(Cmd.right); // dx 100, dy 400
    expect(alignStep(fighter(200, 700), me, 0)).toBe(Cmd.left);
  });

  it('takes the vertical step on an exact tie', () => {
    expect(alignStep(me, fighter(340, 540), 0)).toBe(Cmd.down);
    expect(alignStep(fighter(340, 540), me, 0)).toBe(Cmd.up);
  });

  it('returns cmd unchanged once either line is shared (within half the foe size)', () => {
    expect(alignStep(me, fighter(500, 300), Cmd.left)).toBe(Cmd.left);
    expect(alignStep(me, fighter(500, 339), Cmd.primary)).toBe(Cmd.primary); // dy 39
    expect(alignStep(me, fighter(100, 600), Cmd.up)).toBe(Cmd.up);
  });

  it('is off only when an offset exceeds half the size (41 px)', () => {
    expect(alignStep(me, fighter(500, 341), 0)).toBe(Cmd.down); // dy 41 > 40
  });

  it('replaces the movement and keeps attack bits', () => {
    expect(alignStep(me, fighter(500, 400), Cmd.primary | Cmd.left)).toBe(Cmd.primary | Cmd.down);
  });
});

describe('avoidChord', () => {
  const view = (over: Partial<ArcadeView>): ArcadeView => ({
    meter: SUPER_COST, superActive: false, prevCmd: 0, primaryAge: -1, secondaryAge: -1, ...over,
  }) as unknown as ArcadeView;

  it('does nothing without a bar of meter or while a super runs', () => {
    expect(avoidChord(view({ meter: SUPER_COST - 1 }), Cmd.primary | Cmd.secondary)).toBe(Cmd.primary | Cmd.secondary);
    expect(avoidChord(view({ superActive: true }), Cmd.primary | Cmd.secondary)).toBe(Cmd.primary | Cmd.secondary);
  });

  it('drops the secondary when both attacks rise on the same tick', () => {
    expect(avoidChord(view({}), Cmd.primary | Cmd.secondary)).toBe(Cmd.primary);
    expect(avoidChord(view({}), Cmd.primary | Cmd.secondary | Cmd.left)).toBe(Cmd.primary | Cmd.left);
  });

  it('drops a new secondary when primary was pressed SUPER_CHORD_TICKS or fewer ticks ago', () => {
    expect(SUPER_CHORD_TICKS).toBe(3);
    expect(avoidChord(view({ primaryAge: 0 }), Cmd.secondary)).toBe(0);
    expect(avoidChord(view({ primaryAge: SUPER_CHORD_TICKS }), Cmd.secondary)).toBe(0);
    expect(avoidChord(view({ primaryAge: SUPER_CHORD_TICKS + 1 }), Cmd.secondary)).toBe(Cmd.secondary);
    expect(avoidChord(view({ primaryAge: -1 }), Cmd.secondary)).toBe(Cmd.secondary);
  });

  it('drops a new primary when secondary was pressed within the window', () => {
    expect(avoidChord(view({ secondaryAge: 2 }), Cmd.primary)).toBe(0);
    expect(avoidChord(view({ secondaryAge: SUPER_CHORD_TICKS }), Cmd.primary | Cmd.up)).toBe(Cmd.up);
    expect(avoidChord(view({ secondaryAge: SUPER_CHORD_TICKS + 1 }), Cmd.primary)).toBe(Cmd.primary);
    expect(avoidChord(view({ secondaryAge: -1 }), Cmd.primary)).toBe(Cmd.primary);
  });

  it('leaves an attack that is already held (no new press) alone', () => {
    expect(avoidChord(view({ prevCmd: Cmd.secondary, primaryAge: 0 }), Cmd.secondary)).toBe(Cmd.secondary);
    expect(avoidChord(view({ prevCmd: Cmd.primary, secondaryAge: 0 }), Cmd.primary)).toBe(Cmd.primary);
  });
});

describe('rock geometry', () => {
  it('hitsRock is a strict box overlap (touching edges do not hit)', () => {
    const r = rock(100, 100, 50, 50);
    expect(hitsRock(r, 120, 120, 10, 10)).toBe(true);
    expect(hitsRock(r, 50, 100, 50, 50)).toBe(false); // right edge 100 touches
    expect(hitsRock(r, 150, 100, 50, 50)).toBe(false);
    expect(hitsRock(r, 100, 50, 50, 50)).toBe(false);
    expect(hitsRock(r, 100, 150, 50, 50)).toBe(false);
    expect(hitsRock(r, 49, 100, 52, 50)).toBe(true);
  });

  it('sweptHits covers the box moved by (dx, dy) in each direction', () => {
    const r = rock(200, 200, 50, 50);
    // A 40 px box right of the rock, gap 5 px.
    expect(sweptHits(r, 255, 200, 40, 40, -8, 0)).toBe(true);
    expect(sweptHits(r, 255, 200, 40, 40, -4, 0)).toBe(false);
    // Left of the rock, gap 5 px.
    expect(sweptHits(r, 155, 200, 40, 40, 8, 0)).toBe(true);
    expect(sweptHits(r, 155, 200, 40, 40, 4, 0)).toBe(false);
    // Below, gap 5 px.
    expect(sweptHits(r, 200, 255, 40, 40, 0, -8)).toBe(true);
    expect(sweptHits(r, 200, 255, 40, 40, 0, -4)).toBe(false);
    // Above, gap 5 px.
    expect(sweptHits(r, 200, 155, 40, 40, 0, 8)).toBe(true);
    expect(sweptHits(r, 200, 155, 40, 40, 0, 4)).toBe(false);
  });

  it('sweptHits with a zero step is hitsRock', () => {
    const r = rock(200, 200, 50, 50);
    expect(sweptHits(r, 210, 210, 20, 20, 0, 0)).toBe(true);
    expect(sweptHits(r, 100, 100, 20, 20, 0, 0)).toBe(false);
  });

  it('sweptHits keeps the whole box in the swept area when stepping up or left', () => {
    const r = rock(200, 230, 50, 50);
    expect(sweptHits(r, 200, 200, 40, 40, 0, -8)).toBe(true); // the box's lower part overlaps the rock
    expect(sweptHits(rock(230, 200, 50, 50), 200, 200, 40, 40, -8, 0)).toBe(true);
  });

  it('stepOf maps the movement bits to an ARCADE_AI_ROCK_STEP step, opposites cancelling', () => {
    expect(ARCADE_AI_ROCK_STEP).toBe(8);
    expect(stepOf(0)).toEqual([0, 0]);
    expect(stepOf(Cmd.right)).toEqual([8, 0]);
    expect(stepOf(Cmd.left)).toEqual([-8, 0]);
    expect(stepOf(Cmd.down)).toEqual([0, 8]);
    expect(stepOf(Cmd.up)).toEqual([0, -8]);
    expect(stepOf(Cmd.up | Cmd.left)).toEqual([-8, -8]);
    expect(stepOf(Cmd.left | Cmd.right)).toEqual([0, 0]);
    expect(stepOf(Cmd.up | Cmd.down | Cmd.right)).toEqual([8, 0]);
    expect(stepOf(Cmd.primary)).toEqual([0, 0]);
  });
});

describe('rockOnLine', () => {
  const me = fighter(100, 300); // centre (140, 340)
  const foe = fighter(900, 300); // centre (940, 340)

  it('finds a rock the centre line crosses, and none off the line', () => {
    const on = rock(420, 320, 40, 40);
    expect(rockOnLine(me, foe, [on])).toBe(on);
    expect(rockOnLine(me, foe, [rock(420, 600, 40, 40)])).toBeUndefined();
    expect(rockOnLine(me, foe, [])).toBeUndefined();
  });

  it('returns the first rock along the line when several cross it', () => {
    const near = rock(420, 320, 40, 40);
    const far = rock(700, 320, 40, 40);
    expect(rockOnLine(me, foe, [far, near])).toBe(near);
  });

  it('does not sample the two centres themselves', () => {
    expect(rockOnLine(me, foe, [rock(100, 300, 80, 80)])).toBeUndefined(); // covers self centre, ends before the first sample (190)
    expect(rockOnLine(me, foe, [rock(910, 300, 60, 80)])).toBeUndefined(); // covers foe centre, starts after sample 15 (890)
  });

  it('works along a diagonal', () => {
    const mid = rock(520, 520, 40, 40); // centre line from (140,340) to (940,740): (540,540) is on it
    expect(rockOnLine(me, fighter(900, 700), [mid])).toBe(mid);
  });
});

describe('runCornered', () => {
  it('is false with room behind the hero, true when the away component is under 8 px from the edge', () => {
    expect(runCornered(fighter(900, 300), fighter(1000, 300), PF)).toBe(false); // away is left, 900 px of room
    expect(runCornered(fighter(4, 300), fighter(200, 300), PF)).toBe(true); // 4 px left of the wall
    expect(runCornered(fighter(7, 300), fighter(200, 300), PF)).toBe(true);
    expect(runCornered(fighter(8, 300), fighter(200, 300), PF)).toBe(false); // exactly 8 px is room
  });

  it('measures the right wall for a foe on the left', () => {
    expect(runCornered(fighter(PF.w - 84, 300), fighter(1700, 300), PF)).toBe(true); // 4 px of room
    expect(runCornered(fighter(PF.w - 88, 300), fighter(1700, 300), PF)).toBe(false); // 8 px of room
  });

  it('measures the top and bottom walls for a foe above or below', () => {
    expect(runCornered(fighter(900, PF.y + 4), fighter(900, PF.y + 200), PF)).toBe(true);
    expect(runCornered(fighter(900, PF.y + 8), fighter(900, PF.y + 200), PF)).toBe(false);
    expect(runCornered(fighter(900, PF.y + PF.h - 84), fighter(900, 250), PF)).toBe(true);
  });

  it('on a diagonal away step needs both components blocked', () => {
    // Foe down-right at 100/100: away is up-left.
    expect(runCornered(fighter(4, 300), fighter(104, 400), PF)).toBe(false); // x blocked, y free
    expect(runCornered(fighter(300, PF.y + 4), fighter(400, PF.y + 104), PF)).toBe(false); // y blocked, x free
    expect(runCornered(fighter(4, PF.y + 4), fighter(104, PF.y + 104), PF)).toBe(true);
  });

  it('ignores an axis the foe is far off (the sim drops a component at a 2:1 ratio)', () => {
    // dx 0, dy 100: only the vertical component counts, so a blocked x does not corner.
    expect(runCornered(fighter(4, 300), fighter(4, 400), PF)).toBe(false);
    expect(runCornered(fighter(4, PF.y + 4), fighter(4, PF.y + 104), PF)).toBe(true);
  });

  it('treats identical centres (no away direction) as cornered', () => {
    expect(runCornered(fighter(900, 300), fighter(900, 300), PF)).toBe(true);
  });

  it('drops a component exactly at the 2:1 ratio', () => {
    // dx 100, dy 200: 2 * dx <= dy, so only the vertical component counts and the free x room does not matter.
    expect(runCornered(fighter(300, PF.y + 4), fighter(400, PF.y + 204), PF)).toBe(true);
  });
});

describe('snagLane', () => {
  const me = fighter(100, 300); // centre (140, 340)

  it('faces a foe on the same row within range, either side', () => {
    expect(snagLane(me, fighter(400, 300))).toBe(Cmd.right); // gap 220
    expect(snagLane(fighter(500, 300), fighter(200, 300))).toBe(Cmd.left);
  });

  it('is out of range at exactly SNAG_RANGE_PX of edge gap', () => {
    expect(SNAG_RANGE_PX).toBe(240);
    expect(snagLane(me, fighter(419, 300))).toBe(Cmd.right); // gap 239
    expect(snagLane(me, fighter(420, 300))).toBe(0); // gap 240
  });

  it('needs the foe box to overlap the throw band across the lane', () => {
    expect(SNAG_WIDTH_PX).toBe(40);
    expect(snagLane(me, fighter(400, 359))).toBe(Cmd.right); // |dy| 59: 118 < 120
    expect(snagLane(me, fighter(400, 360))).toBe(0); // |dy| 60: 120 is not < 120
    expect(snagLane(me, fighter(400, 241))).toBe(Cmd.right); // |dy| 59 above
    expect(snagLane(me, fighter(400, 240))).toBe(0);
  });

  it('faces a foe on the same column within range, up or down', () => {
    expect(snagLane(me, fighter(100, 500))).toBe(Cmd.down); // gap 120
    expect(snagLane(fighter(100, 500), fighter(100, 300))).toBe(Cmd.up);
    expect(snagLane(me, fighter(100, 619))).toBe(Cmd.down); // gap 239
    expect(snagLane(me, fighter(100, 620))).toBe(0);
    expect(snagLane(me, fighter(159, 500))).toBe(Cmd.down);
    expect(snagLane(me, fighter(160, 500))).toBe(0);
  });

  it('is 0 for overlapped boxes (the rope would start behind the foe)', () => {
    expect(snagLane(me, fighter(140, 340))).toBe(0);
    expect(snagLane(me, fighter(179, 339))).toBe(0);
    expect(snagLane(me, fighter(180, 300))).toBe(Cmd.right); // touching on x: gapX 0, not overlapped
  });

  it('uses the foe width across a vertical lane and its height across a horizontal one', () => {
    expect(snagLane(me, fighter(140, 500, 200, 80))).toBe(Cmd.down); // dx 100: 200 < 40 + 200
    expect(snagLane(me, fighter(400, 300, 80, 200))).toBe(Cmd.right); // dy 100: 200 < 40 + 200
  });

  it('is 0 when the foe is on neither lane', () => {
    expect(snagLane(me, fighter(400, 600))).toBe(0);
  });
});

describe('boxesOverlap', () => {
  const me = fighter(100, 100);

  it('is a strict overlap on both axes', () => {
    expect(boxesOverlap(me, fighter(179, 100))).toBe(true);
    expect(boxesOverlap(me, fighter(180, 100))).toBe(false);
    expect(boxesOverlap(me, fighter(21, 100))).toBe(true);
    expect(boxesOverlap(me, fighter(20, 100))).toBe(false);
    expect(boxesOverlap(me, fighter(100, 179))).toBe(true);
    expect(boxesOverlap(me, fighter(100, 180))).toBe(false);
    expect(boxesOverlap(me, fighter(179, 180))).toBe(false); // overlaps on x only
  });

  it('uses both boxes sizes', () => {
    expect(boxesOverlap(me, fighter(179, 100, 40, 40))).toBe(true); // centre dx 59 * 2 < 120
    expect(boxesOverlap(me, fighter(180, 100, 40, 40))).toBe(false); // 120 is not < 120
    expect(boxesOverlap(fighter(179, 100, 40, 40), me)).toBe(true);
  });
});

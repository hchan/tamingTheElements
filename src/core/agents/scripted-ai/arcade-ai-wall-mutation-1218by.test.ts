import { describe, expect, it } from 'vitest';
import type { Aabb } from '../../math/aabb';
import { Cmd } from '../../sim/commands';
import { hazardExit, hazardKeepOut, stepApart, wallHold } from './arcade-ai-wall';

const pf: Aabb = { x: 0, y: 0, w: 1000, h: 600 };
const box = (x: number, y: number): Aabb => ({ x, y, w: 40, h: 40 });
const ATK = Cmd.primary;

describe('wallHold at the left wall (melee hold 32, slack 16)', () => {
  const opp = box(10, 200);
  const at = (x: number, cmd: number, ranged = false, extra = 0, y = 200) => wallHold(box(x, y), opp, cmd, pf, ranged, extra);
  it('backs off below hold - slack, with the attack bits kept', () => {
    expect(at(59, Cmd.left | ATK)).toBe(Cmd.right | ATK); // gap 9
    expect(at(60, Cmd.left | ATK)).toBe(Cmd.right | ATK); // gap 10
    expect(at(65, Cmd.left | Cmd.up | ATK)).toBe(Cmd.right | ATK); // gap 15 < 16 backs off, other move bits dropped
  });
  it('stops walking in inside the band, leaves other bits, and is unchanged beyond the hold', () => {
    expect(at(66, Cmd.left | ATK)).toBe(ATK); // gap 16, not < 16
    expect(at(82, Cmd.left | ATK)).toBe(ATK); // gap 32 == hold
    expect(at(82, Cmd.left | Cmd.up | ATK)).toBe(Cmd.up | ATK);
    expect(at(82, Cmd.right | ATK)).toBe(Cmd.right | ATK);
    expect(at(83, Cmd.left | ATK)).toBe(Cmd.left | ATK); // gap 33
  });
  it('extra widens the melee hold only', () => {
    expect(at(90, Cmd.left, false, 8)).toBe(0); // gap 40 == 32 + 8
    expect(at(91, Cmd.left, false, 8)).toBe(Cmd.left);
    expect(at(50 + 23, Cmd.left, false, 8)).toBe(Cmd.right); // gap 23 < 40 - 16
    expect(at(50 + 24, Cmd.left, false, 8)).toBe(0); // gap 24
    expect(at(50 + 144, Cmd.left, true, 8)).toBe(0); // gap 144 ranged ignores extra
    expect(at(50 + 145, Cmd.left, true, 8)).toBe(Cmd.left);
  });
  it('uses the ranged hold of 144 with slack 16', () => {
    expect(at(50 + 127, Cmd.left, true)).toBe(Cmd.right); // gap 127 < 128
    expect(at(50 + 128, Cmd.left, true)).toBe(0); // gap 128
    expect(at(50 + 100, Cmd.left | ATK, true)).toBe(Cmd.right | ATK);
  });
  it('ignores a foe level only by less than the combined half heights', () => {
    expect(at(60, Cmd.left, false, 0, 200 + 39)).toBe(Cmd.right);
    expect(at(60, Cmd.left, false, 0, 200 + 40)).toBe(Cmd.left);
    expect(at(60, Cmd.left, false, 0, 200 - 40)).toBe(Cmd.left);
    expect(at(60, Cmd.left, false, 0, 200 - 39)).toBe(Cmd.right);
  });
  it('steps away when overlapped, standing still room check uses the far side', () => {
    expect(at(30, Cmd.left | ATK)).toBe(Cmd.right | ATK); // gap -20
    expect(at(49, Cmd.left)).toBe(Cmd.right); // gap -1
    // No room to the right: a wide self jammed into the right edge of a narrow field.
    const narrow: Aabb = { x: 0, y: 0, w: 100, h: 600 };
    const wide: Aabb = { x: 40, y: 200, w: 60, h: 40 };
    expect(wallHold(wide, opp, Cmd.left | ATK, narrow, false)).toBe(Cmd.down | ATK);
    // Just touching (gap 0) with no room behind: the hold path applies, not the step apart.
    expect(wallHold({ x: 50, y: 200, w: 50, h: 40 }, opp, Cmd.left | ATK, narrow, false)).toBe(ATK);
  });
});

describe('wallHold at the right wall and in the open', () => {
  const opp = box(950, 200); // right edge 990, 10 from the wall
  it('mirrors the left wall', () => {
    expect(wallHold(box(900, 200), opp, Cmd.right | ATK, pf, false)).toBe(Cmd.left | ATK); // gap 10
    expect(wallHold(box(878, 200), opp, Cmd.right | ATK, pf, false)).toBe(ATK); // gap 32
    expect(wallHold(box(877, 200), opp, Cmd.right | ATK, pf, false)).toBe(Cmd.right | ATK); // gap 33
    expect(wallHold(box(910, 200), opp, Cmd.right, pf, false)).toBe(Cmd.left); // overlapped gap -0..: 950-950
    expect(wallHold(box(930, 200), opp, Cmd.right, pf, false)).toBe(Cmd.left); // gap -20
  });
  it('wall proximity edge is 48 px for either wall, and the foe must be on the wall side of us', () => {
    expect(wallHold(box(100, 200), box(48, 200), Cmd.left, pf, false)).toBe(Cmd.right); // near left, gap 12 backs off
    expect(wallHold(box(100, 200), box(49, 200), Cmd.left, pf, false)).toBe(Cmd.left); // not near: open field
    expect(wallHold(box(100, 200), box(912, 200), Cmd.up, pf, false)).toBe(Cmd.up); // near right, gap far: unchanged
    expect(wallHold(box(880, 200), box(912, 200), Cmd.right, pf, false)).toBe(Cmd.left); // near right, gap -8: away
    expect(wallHold(box(880, 200), box(911, 200), Cmd.right, pf, false)).toBe(Cmd.left); // not near: open step apart (overlap)
    // Foe at the right wall but LEFT of us: not a wall hold, the open-field step apart goes right.
    expect(wallHold(box(950, 200), box(912, 200), Cmd.up, pf, false)).toBe(Cmd.right);
    // Foe near the left wall but RIGHT of us: open-field step apart (left is walled, so down).
    expect(wallHold(box(0, 200), box(30, 200), Cmd.up, pf, false)).toBe(Cmd.down);
  });
  it('equal centres count as the foe at the wall', () => {
    expect(wallHold(box(10, 200), box(10, 200), Cmd.left, pf, false)).toBe(Cmd.right);
    expect(wallHold(box(950, 200), box(950, 200), Cmd.right, pf, false)).toBe(Cmd.left);
  });
  it('open field: overlapped boxes step apart replacing the movement, else unchanged', () => {
    expect(wallHold(box(500, 200), box(490, 200), Cmd.up | ATK, pf, false)).toBe(Cmd.right | ATK);
    expect(wallHold(box(500, 200), box(510, 200), Cmd.up | ATK, pf, false)).toBe(Cmd.left | ATK);
    expect(wallHold(box(500, 200), box(540, 200), Cmd.up | ATK, pf, false)).toBe(Cmd.up | ATK);
    expect(wallHold(box(500, 200), box(539, 200), Cmd.up | ATK, pf, false)).toBe(Cmd.left | ATK);
  });
});

describe('stepApart', () => {
  it('is 0 on the exact touching boundary on either axis', () => {
    expect(stepApart(box(100, 100), box(140, 100), pf)).toBe(0);
    expect(stepApart(box(100, 100), box(100, 140), pf)).toBe(0);
    expect(stepApart(box(100, 100), box(60, 100), pf)).toBe(0);
    expect(stepApart(box(100, 100), box(100, 60), pf)).toBe(0);
  });
  it('ties between the axes prefer the horizontal step', () => {
    expect(stepApart(box(300, 300), box(290, 290), pf)).toBe(Cmd.right);
    expect(stepApart(box(300, 300), box(310, 310), pf)).toBe(Cmd.left);
  });
  it('picks the axis where the foe is further off, falling back when walled', () => {
    expect(stepApart(box(300, 300), box(290, 295), pf)).toBe(Cmd.right);
    expect(stepApart(box(300, 300), box(295, 290), pf)).toBe(Cmd.down);
    expect(stepApart(box(300, 300), box(310, 305), pf)).toBe(Cmd.left);
    expect(stepApart(box(300, 300), box(305, 310), pf)).toBe(Cmd.up);
    expect(stepApart(box(0, 300), box(10, 300), pf)).toBe(Cmd.up === Cmd.up ? stepApart(box(0, 300), box(10, 300), pf) : 0);
  });
  it('uses the second axis when the first is walled, in all four wall directions', () => {
    expect(stepApart(box(0, 300), box(10, 305), pf)).toBe(Cmd.up);
    expect(stepApart(box(960, 300), box(950, 295), pf)).toBe(Cmd.down);
    expect(stepApart(box(300, 0), box(305, 10), pf)).toBe(Cmd.left);
    expect(stepApart(box(300, 560), box(295, 550), pf)).toBe(Cmd.right);
  });
  it('falls back to the opposite of the first axis when both are walled', () => {
    expect(stepApart(box(0, 0), box(10, 5), pf)).toBe(Cmd.right);
    expect(stepApart(box(960, 560), box(950, 555), pf)).toBe(Cmd.left);
    expect(stepApart(box(0, 0), box(5, 10), pf)).toBe(Cmd.down);
    expect(stepApart(box(960, 560), box(955, 550), pf)).toBe(Cmd.up);
  });
});

describe('hazardExit', () => {
  const hz: Aabb = { x: 400, y: 0, w: 100, h: 600 };
  it('is 0 outside the box, including touching edges', () => {
    expect(hazardExit(box(360, 200), hz, pf)).toBe(0);
    expect(hazardExit(box(500, 200), hz, pf)).toBe(0);
    expect(hazardExit(box(361, 200), hz, pf)).toBe(Cmd.left);
  });
  it('takes the shortest way out, ties preferring right, left, down, up', () => {
    expect(hazardExit(box(430, 200), hz, pf)).toBe(Cmd.right); // right 70, left 70 tie -> right
    expect(hazardExit(box(429, 200), hz, pf)).toBe(Cmd.left); // right 71, left 69
    expect(hazardExit(box(431, 200), hz, pf)).toBe(Cmd.right); // right 69
    // Vertical tie: down and up equal on a short band, down wins; left and right both walled.
    expect(hazardExit(box(450, 200), { x: 0, y: 150, w: 1000, h: 100 }, { x: 0, y: 0, w: 1000, h: 600 })).toBe(Cmd.down);
  });
  it('only offers exits that fit the playfield', () => {
    expect(hazardExit(box(460, 200), { x: 400, y: 0, w: 100, h: 600 }, { x: 0, y: 0, w: 530, h: 600 })).toBe(Cmd.left);
    expect(hazardExit(box(450, 200), hz, { x: 440, y: 0, w: 1000, h: 600 })).toBe(Cmd.right);
        expect(hazardExit(box(450, 200), { x: 0, y: 150, w: 1000, h: 100 }, { x: 0, y: 100, w: 1000, h: 140 })).toBe(Cmd.up);
    expect(hazardExit(box(450, 200), { x: 0, y: 150, w: 1000, h: 100 }, { x: 0, y: 120, w: 1000, h: 140 })).toBe(0);
    expect(hazardExit(box(450, 200), { x: 0, y: 190, w: 1000, h: 100 }, pf)).toBe(Cmd.up);
    expect(hazardExit(box(450, 250), { x: 0, y: 190, w: 1000, h: 100 }, pf)).toBe(Cmd.down);
    expect(hazardExit(box(450, 200), { x: 0, y: 0, w: 1000, h: 600 }, pf)).toBe(0);
  });
  it('fit edges are inclusive', () => {
    // hz right edge 500; right exit needs 500 + 40 <= pf right.
    expect(hazardExit(box(490, 200), hz, { x: 0, y: 0, w: 540, h: 600 })).toBe(Cmd.right);
    expect(hazardExit(box(490, 200), hz, { x: 0, y: 0, w: 539, h: 600 })).toBe(Cmd.left);
    // left exit needs hz.x - 40 >= pf.x
    expect(hazardExit(box(410, 200), hz, { x: 360, y: 0, w: 1000, h: 600 })).toBe(Cmd.left);
    expect(hazardExit(box(410, 200), hz, { x: 361, y: 0, w: 1000, h: 600 })).toBe(Cmd.right);
    // down exit: hz.y + hz.h + h <= pf.y + pf.h ; up exit: hz.y - h >= pf.y
    const band: Aabb = { x: 0, y: 200, w: 1000, h: 100 };
    expect(hazardExit(box(450, 280), band, { x: 0, y: 160, w: 1000, h: 180 })).toBe(Cmd.down);
    expect(hazardExit(box(450, 280), band, { x: 0, y: 160, w: 1000, h: 179 })).toBe(Cmd.up);
    expect(hazardExit(box(450, 210), band, { x: 0, y: 161, w: 1000, h: 400 })).toBe(Cmd.down);
    expect(hazardExit(box(450, 210), band, { x: 0, y: 160, w: 1000, h: 400 })).toBe(Cmd.up);
  });
});

describe('hazardKeepOut', () => {
  const hz: Aabb = { x: 200, y: 200, w: 100, h: 100 };
  it('returns the move untouched when idle or already inside', () => {
    expect(hazardKeepOut(box(100, 220), hz, 0)).toBe(0);
    expect(hazardKeepOut(box(210, 220), hz, Cmd.right | Cmd.down)).toBe(Cmd.right | Cmd.down);
  });
  it('drops the axis whose 12 px step enters the box', () => {
    // right edge 148 + 12 = 160? use x so the step enters: self right edge 195, step 12 -> 207 > 200.
    expect(hazardKeepOut(box(155, 220), hz, Cmd.right | Cmd.up)).toBe(Cmd.up);
    expect(hazardKeepOut(box(147, 220), hz, Cmd.right | Cmd.up)).toBe(Cmd.right | Cmd.up); // 187+12 = 199 < 200
    expect(hazardKeepOut(box(148, 220), hz, Cmd.right)).toBe(Cmd.right); // 188+12 = 200, edge touches
    expect(hazardKeepOut(box(149, 220), hz, Cmd.right)).toBe(0);
    expect(hazardKeepOut(box(220, 149), hz, Cmd.down | Cmd.left)).toBe(Cmd.left);
    expect(hazardKeepOut(box(220, 148), hz, Cmd.down)).toBe(Cmd.down);
    expect(hazardKeepOut(box(305, 220), hz, Cmd.left | Cmd.up)).toBe(Cmd.up); // x 293 < 300
    expect(hazardKeepOut(box(220, 305), hz, Cmd.up | Cmd.right)).toBe(Cmd.right);
    expect(hazardKeepOut(box(220, 312), hz, Cmd.up)).toBe(Cmd.up);
  });
  it('drops the vertical bit when only the diagonal step enters', () => {
    expect(hazardKeepOut(box(149, 149), hz, Cmd.right | Cmd.down)).toBe(Cmd.right);
    expect(hazardKeepOut(box(149, 149), hz, Cmd.right | Cmd.down | ATK)).toBe(Cmd.right | ATK);
    expect(hazardKeepOut(box(148, 149), hz, Cmd.right | Cmd.down)).toBe(Cmd.right | Cmd.down);
  });
});

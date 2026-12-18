import { describe, expect, it } from 'vitest';
import { arcadePlayfield } from '../../data/arcade';
import { Cmd } from '../../sim/commands';
import { ARCADE_AI_WALL_HOLD_MELEE_PX, ARCADE_AI_WALL_HOLD_RANGED_PX, ARCADE_AI_WALL_HOLD_SLACK_PX } from './arcade-ai-knobs';
import { hazardExit, hazardKeepOut, stepApart, wallHold } from './arcade-ai-wall';

const pf = arcadePlayfield();
const box = (x: number, y: number, w = 80, h = 80) => ({ x, y, w, h });

describe('stepApart', () => {
  it('is 0 when the boxes do not overlap', () => {
    expect(stepApart(box(100, 300), box(300, 300), pf)).toBe(0);
    expect(stepApart(box(100, 300), box(100, 500), pf)).toBe(0);
  });

  it('walks away from the foe along the dominant axis', () => {
    expect(stepApart(box(100, 300), box(120, 300), pf)).toBe(Cmd.left);
    expect(stepApart(box(120, 300), box(100, 300), pf)).toBe(Cmd.right);
    expect(stepApart(box(300, 300), box(300, 320), pf)).toBe(Cmd.up);
  });

  it('takes the other axis when the first is walled, and the reverse when both are', () => {
    expect(stepApart(box(0, 300), box(20, 300), pf)).toBe(Cmd.down);
    expect(stepApart(box(0, 560), box(20, 560), pf)).toBe(Cmd.right);
  });

  it('breaks an exact tie to the right', () => {
    expect(stepApart(box(500, 300), box(500, 300), pf)).toBe(Cmd.right);
  });
});

describe('wallHold', () => {
  const opp = box(10, 300); // pinned at the left wall
  const melee = (x: number, cmd: number, extra = 0) => wallHold(box(x, 300), opp, cmd, pf, false, extra);

  it('leaves cmd alone beyond the melee hold gap', () => {
    expect(melee(130, Cmd.left | Cmd.primary)).toBe(Cmd.left | Cmd.primary); // gap 40 > 32
  });

  it('stops walking toward the foe inside the hold gap but keeps the attack', () => {
    expect(ARCADE_AI_WALL_HOLD_MELEE_PX).toBe(32);
    expect(melee(120, Cmd.left | Cmd.primary)).toBe(Cmd.primary); // gap 30
    expect(melee(122, Cmd.left)).toBe(0); // gap 32 is still inside the hold
    expect(melee(122, Cmd.up | Cmd.primary)).toBe(Cmd.up | Cmd.primary); // other bits stay
  });

  it('backs off when closer than the hold gap minus the slack', () => {
    expect(ARCADE_AI_WALL_HOLD_SLACK_PX).toBe(16);
    expect(melee(100, Cmd.left | Cmd.primary)).toBe(Cmd.right | Cmd.primary); // gap 10 < 16
  });

  it('steps away from an overlapped foe', () => {
    expect(melee(60, Cmd.left)).toBe(Cmd.right);
  });

  it('widens the melee hold by `extra` only', () => {
    expect(melee(130, Cmd.left, 10)).toBe(0); // gap 40 <= 32 + 10
    expect(wallHold(box(190, 300), opp, Cmd.left, pf, true, 500)).toBe(Cmd.right); // ranged ignores extra: gap 100 < 144 - 16
  });

  it('holds a ranged hero at the longer ranged gap', () => {
    expect(ARCADE_AI_WALL_HOLD_RANGED_PX).toBe(144);
    expect(wallHold(box(220, 300), opp, Cmd.left, pf, true)).toBe(0); // gap 130: inside band, no back-off
    expect(wallHold(box(300, 300), opp, Cmd.left, pf, true)).toBe(Cmd.left); // gap 210 > 144
  });

  it('mirrors at the right wall', () => {
    const r = box(pf.w - 90, 300);
    expect(wallHold(box(pf.w - 90 - 80 - 30, 300), r, Cmd.right | Cmd.primary, pf, false)).toBe(Cmd.primary);
    expect(wallHold(box(pf.w - 90 - 80 - 10, 300), r, Cmd.right, pf, false)).toBe(Cmd.left);
  });

  it('does nothing without vertical overlap', () => {
    expect(wallHold(box(100, 300), box(10, 500), Cmd.left, pf, false)).toBe(Cmd.left);
  });

  it('steps overlapped boxes apart in the open field, replacing the movement bits', () => {
    expect(wallHold(box(860, 300), box(900, 300), Cmd.up | Cmd.primary, pf, false)).toBe(Cmd.left | Cmd.primary);
    expect(wallHold(box(500, 300), box(900, 300), Cmd.up, pf, false)).toBe(Cmd.up);
  });
});

describe('hazardExit', () => {
  const lane = box(400, 200, 96, 440); // a lava lane: full height
  it('is 0 outside the box', () => {
    expect(hazardExit(box(300, 300), lane, pf)).toBe(0);
  });

  it('takes the shortest walk out that fits the field', () => {
    expect(hazardExit(box(420, 300), lane, pf)).toBe(Cmd.right); // 76 right vs 100 left
    expect(hazardExit(box(390, 300), lane, pf)).toBe(Cmd.left); // 70 left vs 106 right
  });

  it('breaks a tie to the right', () => {
    expect(hazardExit(box(408, 300), lane, pf)).toBe(Cmd.right);
  });

  it('is 0 when the box is the whole field', () => {
    expect(hazardExit(box(500, 300), box(pf.x, pf.y, pf.w, pf.h), pf)).toBe(0);
  });

  it('goes up or down only for a gust band', () => {
    expect(hazardExit(box(500, 320), box(0, 300, pf.w, 100), pf)).toBe(Cmd.down);
  });
});

describe('hazardKeepOut', () => {
  const lane = box(400, 200, 96, 440);
  it('drops the axis whose look-ahead step would enter the box, and keeps the other', () => {
    expect(hazardKeepOut(box(310, 300), lane, Cmd.right)).toBe(0);
    expect(hazardKeepOut(box(310, 300), lane, Cmd.right | Cmd.up)).toBe(Cmd.up);
  });

  it('keeps a move that stays out, and a zero move', () => {
    expect(hazardKeepOut(box(300, 300), lane, Cmd.right)).toBe(Cmd.right);
    expect(hazardKeepOut(box(300, 300), lane, 0)).toBe(0);
  });

  it('returns the move as it is from inside the box', () => {
    expect(hazardKeepOut(box(420, 300), lane, Cmd.left)).toBe(Cmd.left);
  });

  it('drops the vertical bit when only the diagonal step enters', () => {
    expect(hazardKeepOut(box(310, 210), box(400, 300, 96, 100), Cmd.right | Cmd.down)).toBe(Cmd.right);
  });
});

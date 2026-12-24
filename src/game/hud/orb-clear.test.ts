import { describe, expect, it } from 'vitest';
import { dropTextsBelowOrbs, orbDrop } from './orb-clear';

const ORB = [{ x: 100, y: 124, w: 124, h: 20 }];

const text = (x: number, y: number) => {
  const t = {
    x, y, originX: 0.5, originY: 0.5, displayWidth: 40, displayHeight: 40,
    setPosition(nx: number, ny: number): void {
      t.x = nx;
      t.y = ny;
    },
  };
  return t;
};
const num = (x: number, y: number) => ({ text: text(x, y), under: false });

describe('orbDrop', () => {
  it('is 0 with no orbs, or off them', () => {
    expect(orbDrop([], 100, 130, 40, 40, 6)).toBe(0);
    expect(orbDrop(ORB, 300, 130, 40, 40, 6)).toBe(0);
    expect(orbDrop(ORB, 100, 150, 40, 40, 6)).toBe(0);
  });

  it('moves a box crossing the row to just under it', () => {
    expect(orbDrop(ORB, 110, 120, 40, 40, 6)).toBe(150 - 120);
  });

  it('then moves past whatever already sits there, only downwards', () => {
    const taken = [{ x: 90, y: 150, w: 80, h: 40 }, { x: 90, y: 196, w: 80, h: 40 }];
    expect(orbDrop(ORB, 110, 120, 40, 40, 6, taken)).toBe(242 - 120);
    expect(orbDrop(ORB, 300, 120, 40, 40, 6, taken)).toBe(0);
  });
});

describe('dropTextsBelowOrbs', () => {
  const frame = { x: 0, y: 0, w: 1280, h: 720 };

  it('maps the HUD rows through a panned, zoomed camera and leaves other texts alone', () => {
    // Zoomed 2x and panned to (500, 100): HUD (100..224, 124..144) is world (550..612, 162..172).
    const under = num(580, 170);
    const clear = num(900, 170);
    dropTextsBelowOrbs([under, clear], ORB, { x: 500, y: 100, w: 640, h: 360 }, frame);
    expect([under.text.x, under.text.y]).toEqual([580, 172 + 3 + 20]);
    expect([clear.text.x, clear.text.y]).toEqual([900, 170]);
  });

  it('stacks two crossing numbers instead of printing one over the other', () => {
    const a = num(160, 140);
    const b = num(160, 140);
    dropTextsBelowOrbs([a, b], ORB, frame, frame);
    expect(a.text.y).toBe(150 + 20);
    expect(b.text.y).toBe(a.text.y + 40 + 6);
  });

  it('keeps a number below once sent there, though it has since risen clear above the row', () => {
    const n = num(160, 110);
    dropTextsBelowOrbs([n], ORB, frame, frame);
    n.text.y = 60; // the next frame: it has shrunk and risen
    dropTextsBelowOrbs([n], ORB, frame, frame);
    expect(n.text.y).toBe(150 + 20);
  });

  it('never moves a number that was above the row all along', () => {
    const n = num(160, 60);
    dropTextsBelowOrbs([n], ORB, frame, frame);
    expect([n.text.y, n.under]).toEqual([60, false]);
  });
});

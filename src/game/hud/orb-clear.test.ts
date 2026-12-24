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
    const under = text(580, 170);
    const clear = text(900, 170);
    dropTextsBelowOrbs([under, clear], ORB, { x: 500, y: 100, w: 640, h: 360 }, frame);
    expect([under.x, under.y]).toEqual([580, 172 + 3 + 20]);
    expect([clear.x, clear.y]).toEqual([900, 170]);
  });

  it('stacks two crossing numbers instead of printing one over the other', () => {
    const a = text(160, 140);
    const b = text(160, 140);
    dropTextsBelowOrbs([a, b], ORB, frame, frame);
    expect(a.y).toBe(150 + 20);
    expect(b.y).toBe(a.y + 40 + 6);
  });
});

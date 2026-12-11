import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { SUPER_NAMES } from '@core/index';
import { LOGICAL_WIDTH } from '../boot/viewport';
import { setFrameBox } from '../views/hero-scale';
import { DIM_DEPTH, SPAN, SUPER_TOP_DEPTH, describeFighters, liftCrossed, nameRect, nameStrokePx, superName } from './super-view-parts';

type Stub = { frame: { width: number; height: number; customData: Record<string, unknown> }; flipX: boolean; x: number; y: number; displayWidth: number; displayHeight: number };
const stub = (o: Partial<Stub> = {}): Stub => ({ frame: { width: 100, height: 100, customData: {} }, flipX: false, x: 0, y: 0, displayWidth: 100, displayHeight: 100, ...o });
const asImg = (s: Stub): Phaser.GameObjects.Image => s as unknown as Phaser.GameObjects.Image;

describe('super view parts', () => {
  it('superName reads the table and falls back to the generic burst for unknown ids', () => {
    expect(superName(0)).toBe(SUPER_NAMES[0]);
    expect(superName(1)).toBe(SUPER_NAMES[1]);
    expect(superName(9999)).toBe(SUPER_NAMES[0]);
    expect(superName(-1)).toBe(SUPER_NAMES[0]);
  });

  it('nameStrokePx thickens the outline only for pale tints', () => {
    expect(nameStrokePx(0x000000)).toBe(5);
    expect(nameStrokePx(0xff0000)).toBe(5);
    expect(nameStrokePx(0xffffff)).toBe(9);
    expect(nameStrokePx(0xe8f4ff)).toBe(9);
  });

  it('the dim and band span is wider than the logical screen, and the title draws above the dim', () => {
    expect(SPAN).toBeGreaterThan(LOGICAL_WIDTH);
    expect(SPAN).toBe(LOGICAL_WIDTH + 640);
    expect(SUPER_TOP_DEPTH).toBe(DIM_DEPTH + 3);
    expect(SUPER_TOP_DEPTH).toBeGreaterThan(DIM_DEPTH);
  });

  it('describeFighters maps an unboxed image through the view and rounds to 1 decimal', () => {
    const out = describeFighters([{ img: asImg(stub({ frame: { width: 0, height: 0, customData: {} }, x: 110, y: 60, displayWidth: 40, displayHeight: 80 })), caster: true }], { x: 10, y: 20, scale: 2 });
    expect(out).toEqual([{ x0: 50, x1: 70, top: 20, bottom: 60, caster: true }]);
    const odd = describeFighters([{ img: asImg(stub({ x: 1, y: 1, displayWidth: 10, displayHeight: 10 })), caster: false }], { x: 0, y: 0, scale: 3 });
    expect(odd[0]).toEqual({ x0: 0.3, x1: 3.7, top: 0.3, bottom: 3.7, caster: false });
  });

  it('describeFighters uses the frame box and its flip, and keeps order and caster flags', () => {
    const boxed = stub({ x: 100, y: 200, displayWidth: 200, displayHeight: 200 });
    setFrameBox(boxed.frame, { x: 10, y: 20, w: 50, h: 60 });
    const flipped = stub({ x: 100, y: 200, displayWidth: 200, displayHeight: 200, flipX: true });
    setFrameBox(flipped.frame, { x: 10, y: 20, w: 50, h: 60 });
    const out = describeFighters([{ img: asImg(boxed), caster: true }, { img: asImg(flipped), caster: false }], { x: 0, y: 0, scale: 1 });
    expect(out[0]).toEqual({ x0: 120, x1: 220, top: 240, bottom: 360, caster: true });
    expect(out[1]).toEqual({ x0: 100 + 2 * 40, x1: 100 + 2 * 90, top: 240, bottom: 360, caster: false });
    expect(describeFighters([], { x: 0, y: 0, scale: 1 })).toEqual([]);
  });

  it('liftCrossed skips the caster, lifts only crossed spans and returns their original depths', () => {
    const mk = (depth: number) => {
      const o = { depth, setDepth(d: number) { o.depth = d; return o; } };
      return o;
    };
    const imgs = [mk(1), mk(2), mk(3), mk(4)];
    const tracked = imgs.map((o, i) => ({ img: o as unknown as Phaser.GameObjects.Image, caster: i === 0 }));
    const spans = [{ top: 0, bottom: 1000 }, { top: 90, bottom: 200 }, { top: 500, bottom: 600 }, { top: 300, bottom: 400 }] as never;
    const lifted = liftCrossed(spans, tracked, 100, 20);
    expect(lifted.map((l) => l.depth)).toEqual([2]);
    expect(lifted[0]?.img).toBe(tracked[1]?.img);
    expect(imgs.map((o) => o.depth)).toEqual([1, DIM_DEPTH + 2.9, 3, 4]);
    expect(liftCrossed(spans, tracked.slice(0, 1), 100, 20)).toEqual([]);
  });

  it('nameRect centres the title on cx and bandY - 26 * k', () => {
    const name = { width: 200, height: 40 } as unknown as Phaser.GameObjects.Text;
    expect(nameRect(name, 640, 300, 1)).toEqual({ x0: 540, y0: 254, x1: 740, y1: 294 });
    expect(nameRect(name, 640, 300, 2)).toEqual({ x0: 540, y0: 228, x1: 740, y1: 268 });
  });
});

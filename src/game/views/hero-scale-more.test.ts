import { describe, expect, it } from 'vitest';
import { clampSpanX, drawnBox, fitToBox, setFrameBox, type Box, type BoxedImage } from './hero-scale';

function img(frameW: number, frameH: number, box?: Box): { image: BoxedImage; calls: { size?: [number, number]; pos?: [number, number] } } {
  const calls: { size?: [number, number]; pos?: [number, number] } = {};
  const frame = { width: frameW, height: frameH, customData: {} };
  if (box) setFrameBox(frame, box);
  const image: BoxedImage = {
    x: 10,
    y: 20,
    flipX: false,
    displayWidth: 100,
    displayHeight: 100,
    frame,
    setPosition: (x, y) => {
      calls.pos = [x, y];
    },
    setDisplaySize: (w, h) => {
      calls.size = [w, h];
    },
  };
  return { image, calls };
}

describe('hero-scale fitToBox', () => {
  it('scales width and height independently from the box ratio', () => {
    const { image, calls } = img(240, 300, { x: 40, y: 50, w: 120, h: 100 });
    fitToBox(image, 500, 600, 240, 400);
    // sx = 240 / 120 = 2, sy = 400 / 100 = 4
    expect(calls.size).toEqual([480, 1200]);
    expect(calls.pos).toEqual([500 - 40 * 2, 600 - 50 * 4]);
  });

  it('an unboxed frame simply fills the visual box at its position', () => {
    const { image, calls } = img(240, 240);
    fitToBox(image, 7, 8, 90, 70);
    expect(calls.size).toEqual([90, 70]);
    expect(calls.pos).toEqual([7, 8]);
  });
});

describe('hero-scale degenerate frames', () => {
  it('drawnBox falls back to the whole image when only the frame width is zero', () => {
    const { image } = img(0, 240, { x: 0, y: 0, w: 10, h: 10 });
    expect(drawnBox(image, { x: 0, y: 0, w: 0, h: 0 })).toEqual({ x: 10, y: 20, w: 100, h: 100 });
  });

  it('drawnBox falls back to the whole image when only the frame height is zero', () => {
    const { image } = img(240, 0, { x: 0, y: 0, w: 10, h: 10 });
    expect(drawnBox(image, { x: 0, y: 0, w: 0, h: 0 })).toEqual({ x: 10, y: 20, w: 100, h: 100 });
  });
});

describe('hero-scale clampSpanX exact fit', () => {
  it('a span exactly as wide as the room is never shifted, even when offset', () => {
    expect(clampSpanX(-10, 1910, 0, 1920)).toBe(0);
    expect(clampSpanX(10, 1930, 0, 1920)).toBe(0);
  });
});

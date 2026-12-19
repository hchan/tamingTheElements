import { describe, expect, it } from 'vitest';
import { FRAME, mirrorFrames } from '../../tools/assets/mirror-map-strips';

const img = (width: number, height: number): { width: number; height: number; data: Uint8Array } => {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) data.set([x, y, 7, 200], (y * width + x) * 4);
  return { width, height, data };
};

describe('mirror-map-strips exact values', () => {
  it('FRAME is 80', () => {
    expect(FRAME).toBe(80);
  });

  it('mirrors each frame block in place with a small frame width', () => {
    const out = mirrorFrames(img(6, 2), 3);
    expect(out.width).toBe(6);
    expect(out.height).toBe(2);
    const row = (y: number): number[] => Array.from({ length: 6 }, (_, x) => out.data[(y * 6 + x) * 4] as number);
    expect(row(0)).toEqual([2, 1, 0, 5, 4, 3]);
    expect(row(1)).toEqual([2, 1, 0, 5, 4, 3]);
  });

  it('keeps rows and the other three channels of each pixel with it', () => {
    const out = mirrorFrames(img(4, 3), 2);
    const px = (x: number, y: number): number[] => Array.from(out.data.subarray((y * 4 + x) * 4, (y * 4 + x) * 4 + 4));
    expect(px(0, 2)).toEqual([1, 2, 7, 200]);
    expect(px(1, 1)).toEqual([0, 1, 7, 200]);
    expect(px(2, 0)).toEqual([3, 0, 7, 200]);
    expect(px(3, 2)).toEqual([2, 2, 7, 200]);
  });

  it('uses 80 as the default frame width and is its own inverse', () => {
    const src = img(160, 1);
    const out = mirrorFrames(src);
    expect(out.data[0]).toBe(79);
    expect(out.data[79 * 4]).toBe(0);
    expect(out.data[80 * 4]).toBe(159);
    expect(out.data[159 * 4]).toBe(80);
    expect(mirrorFrames(out).data).toEqual(src.data);
  });

  it('does not mutate the input and returns a fresh buffer', () => {
    const src = img(4, 1);
    const before = Uint8Array.from(src.data);
    const out = mirrorFrames(src, 4);
    expect(src.data).toEqual(before);
    expect(out.data).not.toBe(src.data);
    expect(out.data.length).toBe(src.data.length);
  });
});

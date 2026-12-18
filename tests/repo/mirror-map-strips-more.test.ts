import { describe, expect, it } from 'vitest';
import { FRAME, mirrorFrames } from '../../tools/assets/mirror-map-strips';
import type { Image } from '../../tools/assets/png-lite';

/** Two default-sized frames, 2 rows; each pixel carries its own x, y and distinct G/B/A channels. */
function strip(frames: number, height: number): Image {
  const width = FRAME * frames;
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) data.set([x % 251, y + 1, (x * 3) % 253, 10 + (x % 7)], (y * width + x) * 4);
  }
  return { width, height, data };
}
const pixel = (img: Image, x: number, y: number): number[] => Array.from(img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 4));

describe('mirrorFrames: default frame width and channels', () => {
  it('the default frame width is 80', () => {
    expect(FRAME).toBe(80);
  });
  it('mirrors 80 px frames by default, all four channels, rows untouched', () => {
    const src = strip(2, 3);
    const out = mirrorFrames(src);
    for (let y = 0; y < 3; y++) {
      for (const x of [0, 1, 39, 40, 78, 79, 80, 81, 119, 120, 158, 159]) {
        const f = Math.floor(x / 80) * 80;
        expect(pixel(out, x, y)).toEqual(pixel(src, f + 79 - (x - f), y));
      }
    }
  });
  it('the outer edges swap: first pixel of a frame becomes its last and vice versa', () => {
    const src = strip(1, 1);
    const out = mirrorFrames(src);
    expect(pixel(out, 0, 0)).toEqual(pixel(src, 79, 0));
    expect(pixel(out, 79, 0)).toEqual(pixel(src, 0, 0));
  });
  it('a custom frame width is honoured and does not mix neighbouring frames', () => {
    const w = 6;
    const data = new Uint8Array(w * 4);
    for (let x = 0; x < w; x++) data.set([x, 0, 0, 255], x * 4);
    const out = mirrorFrames({ width: w, height: 1, data }, 3);
    expect(Array.from({ length: w }, (_, x) => pixel(out, x, 0)[0])).toEqual([2, 1, 0, 5, 4, 3]);
  });
});

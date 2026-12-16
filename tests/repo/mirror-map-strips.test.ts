import { describe, expect, it } from 'vitest';
import { mirrorFrames } from '../../tools/assets/mirror-map-strips';
import type { Image } from '../../tools/assets/png-lite';

// 2 frames of width 4, height 2; every pixel unique (red channel = index).
const FRAME = 4;
function synth(): Image {
  const width = FRAME * 2;
  const height = 2;
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) data.set([i, 0, 0, 255], i * 4);
  return { width, height, data };
}
const px = (img: Image, x: number, y: number): number => img.data[(y * img.width + x) * 4] ?? -1;

describe('mirrorFrames', () => {
  it('flips each frame left-right and keeps frame order', () => {
    const src = synth();
    const out = mirrorFrames(src, FRAME);
    for (let y = 0; y < src.height; y++) {
      for (let f = 0; f < 2; f++) {
        for (let i = 0; i < FRAME; i++) expect(px(out, f * FRAME + i, y)).toBe(px(src, f * FRAME + FRAME - 1 - i, y));
      }
    }
  });
  it('keeps the size and does not mutate the input', () => {
    const src = synth();
    const before = Array.from(src.data);
    const out = mirrorFrames(src, FRAME);
    expect([out.width, out.height, out.data.length]).toEqual([src.width, src.height, src.data.length]);
    expect(Array.from(src.data)).toEqual(before);
  });
  it('is its own inverse', () => {
    const src = synth();
    expect(Array.from(mirrorFrames(mirrorFrames(src, FRAME), FRAME).data)).toEqual(Array.from(src.data));
  });
});

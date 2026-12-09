import { describe, expect, it } from 'vitest';
import { renderFrame } from '../../tools/assets/bake-rig-render';
import type { Placed, RigAction, RigPart } from '../../tools/assets/bake-rig-types';
import type { Image } from '../../tools/assets/png-lite';

const FRAME = 4;
type Rgba = readonly [number, number, number, number];

const solid = (w: number, h: number, px: Rgba): Image => ({
  width: w,
  height: h,
  data: Uint8Array.from(Array.from({ length: w * h }, () => px).flat()),
});
const RED: Rgba = [255, 0, 0, 255];
const BLUE: Rgba = [0, 0, 255, 255];

function place(
  id: string,
  px: Rgba,
  at: [number, number],
  over: { z?: number; hide?: boolean; parent?: string; size?: number } = {},
): Placed {
  const part = { id, parent: over.parent } as unknown as RigPart;
  const size = over.size ?? 2;
  return {
    part,
    img: solid(size, size, px),
    pivot: [0, 0],
    at,
    z: over.z ?? 0,
    hide: over.hide ?? false,
  };
}
const at = (img: Image, x: number, y: number): number[] =>
  Array.from(img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 4));
/** Row-major list of the coordinates whose alpha is non-zero. */
const covered = (img: Image): string[] => {
  const out: string[] = [];
  for (let y = 0; y < img.height; y++)
    for (let x = 0; x < img.width; x++)
      if (at(img, x, y)[3] !== 0) out.push(`${String(x)},${String(y)}`);
  return out;
};
const render = (placed: Placed[], curves?: RigAction['curves'], f = 0): Image =>
  renderFrame(placed, curves, f, FRAME);

describe('renderFrame (direct)', () => {
  it('draws an opaque part at its position with pivot 0', () => {
    const img = render([place('a', RED, [1, 1])]);
    expect(img.width).toBe(FRAME);
    expect(img.height).toBe(FRAME);
    expect(covered(img)).toEqual(['1,1', '2,1', '1,2', '2,2']);
    expect(at(img, 1, 1)).toEqual([255, 0, 0, 255]);
  });

  it('draws higher z over lower z whatever the array order', () => {
    const lo = place('lo', RED, [1, 1], { z: 0 });
    const hi = place('hi', BLUE, [1, 1], { z: 1 });
    expect(at(render([lo, hi]), 1, 1)).toEqual([0, 0, 255, 255]);
    expect(at(render([hi, lo]), 1, 1)).toEqual([0, 0, 255, 255]);
  });

  it('keeps array order for equal z (later draws on top)', () => {
    const r = place('r', RED, [1, 1]);
    const b = place('b', BLUE, [1, 1]);
    expect(at(render([r, b]), 1, 1)).toEqual([0, 0, 255, 255]);
    expect(at(render([b, r]), 1, 1)).toEqual([255, 0, 0, 255]);
  });

  it('draws nothing for a hidden part but a child still uses its transform', () => {
    const parent = place('p', RED, [1, 1], { hide: true });
    expect(covered(render([parent]))).toEqual([]);
    const child = place('c', BLUE, [1, 0], { parent: 'p', size: 1 });
    const img = render([parent, child]);
    expect(covered(img)).toEqual(['2,1']);
    expect(at(img, 2, 1)).toEqual([0, 0, 255, 255]);
  });

  it('blends a half-alpha pixel over an opaque one', () => {
    const under = place('u', RED, [1, 1], { z: 0, size: 1 });
    const over = place('o', [0, 0, 255, 128], [1, 1], { z: 1, size: 1 });
    expect(at(render([under, over]), 1, 1)).toEqual([127, 0, 128, 255]);
  });

  it('shifts output by one pixel for a curve dx of +1 at that frame', () => {
    const p = [place('a', RED, [0, 0], { size: 1 })];
    const curves: RigAction['curves'] = { a: { dx: [0, 1] } };
    expect(covered(render(p, curves, 0))).toEqual(['0,0']);
    expect(covered(render(p, curves, 1))).toEqual(['1,0']);
  });

  it('draws nothing when the scale is 0 (determinant 0)', () => {
    expect(covered(render([place('a', RED, [1, 1])], { a: { sx: [0] } }))).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { OPAQUE_ALPHA_MIN, frameOpaque, opaqueColumns, setFrameOpaque, type OpaqueFrame } from './opaque-span';

/** Builds a w x h RGBA block with the given (x, y, alpha) texels set. */
function block(w: number, h: number, texels: Array<[number, number, number]>): Uint8Array {
  const d = new Uint8Array(w * h * 4);
  for (const [x, y, a] of texels) d[(y * w + x) * 4 + 3] = a;
  return d;
}

describe('opaque-span more', () => {
  it('the default alpha threshold is 32 and is inclusive', () => {
    expect(OPAQUE_ALPHA_MIN).toBe(32);
    expect(opaqueColumns(block(4, 2, [[1, 0, 31]]), 4, 2)).toBeUndefined();
    expect(opaqueColumns(block(4, 2, [[1, 0, 32]]), 4, 2)).toEqual([1, 2]);
  });
  it('honours a custom alphaMin', () => {
    const d = block(4, 2, [[1, 0, 100]]);
    expect(opaqueColumns(d, 4, 2, 101)).toBeUndefined();
    expect(opaqueColumns(d, 4, 2, 100)).toEqual([1, 2]);
    expect(opaqueColumns(block(4, 2, [[2, 1, 5]]), 4, 2, 1)).toEqual([2, 3]);
  });
  it('scans every row on a non-square block and takes the global min and max column', () => {
    const d = block(6, 3, [[4, 0, 255], [1, 2, 255], [3, 1, 255]]);
    expect(opaqueColumns(d, 6, 3)).toEqual([1, 5]);
    expect(opaqueColumns(block(6, 3, [[5, 2, 255]]), 6, 3)).toEqual([5, 6]);
    expect(opaqueColumns(block(6, 3, [[0, 2, 255]]), 6, 3)).toEqual([0, 1]);
  });
  it('reads the alpha byte only, not the colour bytes', () => {
    const d = new Uint8Array(2 * 1 * 4);
    d[0] = 255;
    d[1] = 255;
    d[2] = 255;
    expect(opaqueColumns(d, 2, 1)).toBeUndefined();
  });
  it('treats missing texels as transparent and an empty block as undefined', () => {
    expect(opaqueColumns([], 3, 3)).toBeUndefined();
    expect(opaqueColumns(new Uint8Array(0), 0, 0)).toBeUndefined();
  });
  it('a block with texels at both edges spans the whole width', () => {
    expect(opaqueColumns(block(3, 1, [[0, 0, 255], [2, 0, 255]]), 3, 1)).toEqual([0, 3]);
  });
  it('frameOpaque is undefined for unmeasured, empty or inverted spans', () => {
    expect(frameOpaque({ width: 10, customData: {} })).toBeUndefined();
    expect(frameOpaque({ width: 10, customData: undefined as unknown as object })).toBeUndefined();
    expect(frameOpaque({ width: 10, customData: { tteOpaqueX: [4, 4] } })).toBeUndefined();
    expect(frameOpaque({ width: 10, customData: { tteOpaqueX: [5, 4] } })).toBeUndefined();
    expect(frameOpaque({ width: 10, customData: { tteOpaqueX: [4, 5] } })).toEqual([4, 5]);
  });
  it('setFrameOpaque stores under tteOpaqueX as a copy', () => {
    const f: OpaqueFrame = { width: 10, customData: {} };
    const cols: [number, number] = [2, 7];
    setFrameOpaque(f, cols);
    const stored = (f.customData as Record<string, unknown>)['tteOpaqueX'];
    expect(stored).toEqual([2, 7]);
    expect(stored).not.toBe(cols);
    cols[0] = 99;
    expect(frameOpaque(f)).toEqual([2, 7]);
  });
});

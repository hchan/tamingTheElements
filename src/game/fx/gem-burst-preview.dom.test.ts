import { describe, expect, it } from 'vitest';
import { drawGemBurstPreview, PREVIEW_CELL, type PreviewCtx } from './gem-burst-preview';
import { burstCount } from './gem-burst';
import { GEM_ELEMENTS } from './gem-shapes';

function recorder(): { ctx: PreviewCtx; fills: number[]; cells: Set<number>; lastX: { v: number } } {
  const fills: number[] = [];
  const cells = new Set<number>();
  const lastX = { v: 0 };
  const ctx: PreviewCtx = {
    fillStyle: '', strokeStyle: '',
    fillRect: () => undefined,
    beginPath: () => undefined,
    moveTo: (x) => { lastX.v = x; cells.add(Math.floor(x / PREVIEW_CELL)); },
    lineTo: () => undefined,
    closePath: () => undefined,
    fill: () => { fills.push(1); },
    stroke: () => undefined,
  };
  return { ctx, fills, cells, lastX };
}

describe('gem burst preview', () => {
  it('draws the shard outlines of all 4 elements', () => {
    const r = recorder();
    expect(drawGemBurstPreview(r.ctx)).toEqual([...GEM_ELEMENTS]);
    expect(r.fills.length).toBe(GEM_ELEMENTS.reduce((n, e) => n + burstCount(e, 'pickup'), 0));
    expect(r.cells.size).toBe(4);
  });
});

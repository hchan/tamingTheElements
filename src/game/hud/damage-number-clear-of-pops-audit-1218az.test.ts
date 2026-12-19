import { describe, expect, it } from 'vitest';
import { clearOfPops, type HudRect } from './damage-number-math';

const FRAME: HudRect = { x: 0, y: 0, w: 1000, h: 600 };
const A: HudRect = { x: 440, y: 250, w: 60, h: 60 };
const B: HudRect = { x: 500, y: 250, w: 20, h: 60 };

describe('clearOfPops multi-pass audit (1218az)', () => {
  it('resolves a two-obstacle chain by sliding sideways on a later pass, not by lifting', () => {
    const out = { x: 0, y: 0 };
    const r = clearOfPops(500, 300, 20, 20, FRAME, [B, A], 2, out);
    expect(r).toBe(out);
    expect(out).toEqual({ x: 548, y: 300 });
  });

  it('only the first count obstacles are considered', () => {
    const out = { x: 0, y: 0 };
    clearOfPops(500, 300, 20, 20, FRAME, [B, A], 1, out);
    expect(out).toEqual({ x: 472, y: 300 });
  });
});

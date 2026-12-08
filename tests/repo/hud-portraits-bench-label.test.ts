import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BENCH_LABEL_PX, BENCH_LABEL_ROW, markerLabelSlot } from '../../src/game/hud/bench-support-markers';

const src = readFileSync('src/game/hud/hud-portraits.ts', 'utf8');

describe('bench marker label in hud-portraits', () => {
  it('draws the number at the 12 px size from markerLabelSlot, not a hard-coded 10 px row', () => {
    expect(BENCH_LABEL_PX).toBe(12);
    expect(src).toContain('markerLabelSlot(');
    expect(src).toContain('BENCH_LABEL_PX');
    expect(src).not.toMatch(/fontSize: '10px'/);
    expect(src).not.toMatch(/i \* 11\)/);
  });
  it('rows are spaced by the label row pitch', () => {
    const a = markerLabelSlot({ x: 0, y: 0, size: 60 }, 0);
    const b = markerLabelSlot({ x: 0, y: 0, size: 60 }, 1);
    expect(b.y - a.y).toBe(BENCH_LABEL_ROW);
  });
});

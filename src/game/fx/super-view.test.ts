import { describe, expect, it } from 'vitest';
import { ELEMENT_COLORS } from './element-colors';
import { bandFill, nameStrokePx } from './super-view';

describe('super name outline (QA r73)', () => {
  it('is thicker for a pale tint than for a dark one', () => {
    expect(nameStrokePx(0xe8f0ff)).toBeGreaterThan(nameStrokePx(0x402010));
  });
  it('is at least the base outline for every element', () => {
    for (const c of Object.values(ELEMENT_COLORS)) expect(nameStrokePx(c)).toBeGreaterThanOrEqual(5);
  });
});

describe('super band wash (arena-floor-art-r2-minors)', () => {
  const luma = (c: number): number => ((c >> 16) & 255) * 0.299 + ((c >> 8) & 255) * 0.587 + (c & 255) * 0.114;
  it('the air wash is a deep storm slate, darker than every other element', () => {
    expect(luma(bandFill('air'))).toBeLessThan(60);
    for (const el of ['fire', 'water', 'earth'] as const) expect(luma(bandFill('air'))).toBeLessThan(luma(bandFill(el)));
  });
});

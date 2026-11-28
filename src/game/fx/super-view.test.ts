import { describe, expect, it } from 'vitest';
import { ELEMENT_COLORS } from './element-colors';
import { nameStrokePx } from './super-view';

describe('super name outline (QA r73)', () => {
  it('is thicker for a pale tint than for a dark one', () => {
    expect(nameStrokePx(0xe8f0ff)).toBeGreaterThan(nameStrokePx(0x402010));
  });
  it('is at least the base outline for every element', () => {
    for (const c of Object.values(ELEMENT_COLORS)) expect(nameStrokePx(c)).toBeGreaterThanOrEqual(5);
  });
});

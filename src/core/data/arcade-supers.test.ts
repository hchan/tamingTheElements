import { describe, expect, it } from 'vitest';
import { CHARACTER_WIDTH } from './chapters';
import { SUPER_QUAKE_RING_PX, quakeRingSide } from './arcade-supers';

describe('quakeRingSide', () => {
  it('returns the base ring size for a 1x caster at 1000 pm', () => {
    SUPER_QUAKE_RING_PX.forEach((px, ring) => { expect(quakeRingSide(ring, 1000, CHARACTER_WIDTH)).toBe(px); });
  });

  it('scales the ring by scalePm and floors the result', () => {
    expect(quakeRingSide(0, 1500, CHARACTER_WIDTH)).toBe(240);
    expect(quakeRingSide(0, 333, CHARACTER_WIDTH)).toBe(53);
  });

  it('grows by the caster width past a 1x hero', () => {
    expect(quakeRingSide(1, 1000, CHARACTER_WIDTH * 2)).toBe(320 + CHARACTER_WIDTH);
  });

  it('never shrinks for a caster narrower than 1x', () => {
    expect(quakeRingSide(1, 1000, CHARACTER_WIDTH - 30)).toBe(320);
  });

  it('treats an out-of-range ring as zero base', () => {
    expect(quakeRingSide(99, 1000, CHARACTER_WIDTH)).toBe(0);
    expect(quakeRingSide(99, 1000, CHARACTER_WIDTH + 10)).toBe(10);
  });
});

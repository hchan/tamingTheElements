import { describe, expect, it } from 'vitest';
import { CHARACTER_WIDTH } from './chapters';
import {
  quakeRingSide,
  RACE_SUPERS,
  SUPER_BURST,
  SUPER_NAMES,
  SUPER_QUAKE_RING_PX,
  SUPER_SPECS,
  superOf,
} from './arcade-supers';

describe('quakeRingSide', () => {
  it('returns the raw ring size at scale 1000 for a standard-width caster', () => {
    SUPER_QUAKE_RING_PX.forEach((px, ring) => {
      expect(quakeRingSide(ring, 1000, CHARACTER_WIDTH)).toBe(px);
    });
  });

  it('scales per mille and floors', () => {
    expect(quakeRingSide(0, 1500, CHARACTER_WIDTH)).toBe(240);
    expect(quakeRingSide(0, 1001, CHARACTER_WIDTH)).toBe(Math.floor((160 * 1001) / 1000));
  });

  it('adds extra caster width but never subtracts for a narrow caster', () => {
    expect(quakeRingSide(1, 1000, CHARACTER_WIDTH + 40)).toBe(360);
    expect(quakeRingSide(1, 1000, CHARACTER_WIDTH - 30)).toBe(320);
  });

  it('treats an out-of-range ring as zero size plus caster bonus', () => {
    expect(quakeRingSide(99, 1000, CHARACTER_WIDTH)).toBe(0);
    expect(quakeRingSide(99, 1000, CHARACTER_WIDTH + 10)).toBe(10);
  });
});

describe('super specs', () => {
  it('SUPER_SPECS is sorted by unique id and SUPER_NAMES mirrors it', () => {
    const ids = SUPER_SPECS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(ids.slice().sort((a, b) => a - b));
    expect(SUPER_NAMES).toEqual(SUPER_SPECS.map((s) => s.name));
  });

  it('superOf returns the race super, falling back to the elemental burst', () => {
    for (const [slug, spec] of Object.entries(RACE_SUPERS)) expect(superOf(slug)).toBe(spec);
    expect(superOf('no-such-race')).toBe(SUPER_BURST);
  });
});

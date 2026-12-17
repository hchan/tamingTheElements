import { describe, expect, it } from 'vitest';
import {
  BIT, CC_FRAMES, CC_HOLDS, CC_LINE_SHAPES, CC_LOOKS, CC_PRIORITY, CC_SHAPES, REDUCED_RELEASE_MS, RELEASE_MS, TICK_MS, releaseTicks,
  type CcKind, type CcRelease,
} from './cc-fx-look';

const KINDS = Object.keys(CC_LOOKS) as CcKind[];

describe('cc-fx-look tables', () => {
  it('lists every CcKind exactly once in CC_PRIORITY', () => {
    expect([...CC_PRIORITY].sort()).toEqual([...KINDS].sort());
    expect(new Set(CC_PRIORITY).size).toBe(CC_PRIORITY.length);
  });

  it('BIT covers every kind with unique powers of two', () => {
    expect(Object.keys(BIT).sort()).toEqual([...KINDS].sort());
    const vals = Object.values(BIT);
    expect(new Set(vals).size).toBe(vals.length);
    for (const v of vals) expect(v > 0 && (v & (v - 1)) === 0, String(v)).toBe(true);
  });

  it('every CC_LOOKS word is 1 to 8 chars, with a valid glyph and colour', () => {
    const lens: Record<string, number> = {};
    for (const k of KINDS) {
      const l = CC_LOOKS[k];
      lens[k] = l.word.length;
      expect(l.word.length, k).toBeLessThanOrEqual(8);
      expect(l.glyph.length % 2, k).toBe(0);
      expect(l.glyph.length, k).toBeGreaterThanOrEqual(4);
      for (const n of l.glyph) expect(Math.abs(n), k).toBeLessThanOrEqual(1);
      expect(l.color, k).toBeGreaterThanOrEqual(0);
      expect(l.color, k).toBeLessThanOrEqual(0xffffff);
    }
    expect(lens).toEqual({ reel: 4, stagger: 7, recoil: 6, drag: 4, gust: 5, snared: 7, mired: 5, locked: 6, flung: 5, iced: 4, silenced: 8, downed: 6, dazed: 5 });
    const words = KINDS.map((k) => CC_LOOKS[k].word);
    expect(new Set(words).size).toBe(words.length);
  });

  it('line shapes are known shapes and CC_FRAMES excludes them', () => {
    expect(new Set(CC_SHAPES).size).toBe(CC_SHAPES.length);
    for (const s of CC_LINE_SHAPES) expect(CC_SHAPES, s).toContain(s);
    for (const s of CC_FRAMES) expect(CC_LINE_SHAPES, s).not.toContain(s);
    expect([...CC_FRAMES, ...CC_LINE_SHAPES].sort()).toEqual([...CC_SHAPES].sort());
  });

  it('CC_HOLDS covers every kind with a boolean', () => {
    expect(Object.keys(CC_HOLDS).sort()).toEqual([...KINDS].sort());
    for (const k of KINDS) expect(typeof CC_HOLDS[k], k).toBe('boolean');
  });
});

describe('releaseTicks', () => {
  const releases = Object.keys(RELEASE_MS) as Exclude<CcRelease, 'none'>[];

  it('none is 0 in both motion modes', () => {
    expect(releaseTicks('none', false)).toBe(0);
    expect(releaseTicks('none', true)).toBe(0);
  });

  it('uses RELEASE_MS over TICK_MS normally, whole ticks', () => {
    for (const r of releases) expect(releaseTicks(r, false), r).toBe(RELEASE_MS[r] / TICK_MS);
    expect(releaseTicks('snap', false)).toBe(3);
    // slack and burst (250 ms) are half-ticks today; callers must tolerate fractions.
    expect(releaseTicks('slack', false)).toBe(12.5);
    expect(releaseTicks('burst', false)).toBe(12.5);
  });

  it('12.5 is intended: the fractional length is kept, not rounded (consumers use age / len and len > age)', () => {
    for (const r of ['slack', 'burst'] as const) {
      const len = releaseTicks(r, false);
      expect(len * TICK_MS).toBe(RELEASE_MS[r]); // rounding would break the ms round trip
      expect(len > 12 && len < 13).toBe(true);
      expect(12 / len).toBeLessThan(1); // last whole tick (12) is still inside the beat
      expect(13 / len).toBeGreaterThan(1); // tick 13 is past it
    }
  });

  it('reduced motion gives the same short fade for every release', () => {
    for (const r of releases) expect(releaseTicks(r, true), r).toBe(REDUCED_RELEASE_MS / TICK_MS);
  });
});

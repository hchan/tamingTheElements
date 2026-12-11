import { describe, expect, it } from 'vitest';
import { HURL_HIT_TICKS, ROLL_HIT_TICKS, hurlImpact, paintRockHit, rollImpact } from './quarrak-hit-fx';
import { recordGfx } from './record-gfx-testkit';

describe('quarrak hit fx', () => {
  it('is drawn while live and gone after its ticks or before the cast', () => {
    expect(hurlImpact(0, 0, 0, 0, false)?.shards).toHaveLength(16);
    expect(hurlImpact(0, 0, 0, HURL_HIT_TICKS + 1, false)).toBeUndefined();
    expect(rollImpact(0, 0, 0, ROLL_HIT_TICKS + 1, false)).toBeUndefined();
    expect(rollImpact(0, 0, 0, -1, false)).toBeUndefined();
  });
  it('lands at the far end of the cast on the facing side', () => {
    expect(hurlImpact(100, 0, 0, 3, false)?.ring.x).toBe(330);
    expect(hurlImpact(100, 0, 4, 3, false)?.ring.x).toBe(-130);
    expect(rollImpact(100, 0, 0, 3, false)?.ring.x).toBe(400);
  });
  it('the dust cloud spreads and fades; the boulder breaks into more shards than the rock', () => {
    const a = rollImpact(0, 0, 0, 2, false);
    const b = rollImpact(0, 0, 0, 18, false);
    expect(b?.ring.r).toBeGreaterThan(a?.ring.r ?? 0);
    expect(b?.alpha).toBeLessThan(a?.alpha ?? 0);
    expect(rollImpact(0, 0, 0, 12, false)?.shards.length).toBeGreaterThan(hurlImpact(0, 0, 0, 8, false)?.shards.length ?? 99);
  });
  it('Hurl Rock bursts bigger than before and adds a soft, dull flash that shrinks and fades; Boulder Roll has none', () => {
    const a = hurlImpact(0, 0, 0, 1, false);
    const b = hurlImpact(0, 0, 0, 14, false);
    expect(a?.flash?.a).toBeGreaterThan(0);
    expect(a?.flash?.a).toBeLessThanOrEqual(0.25);
    expect(b?.flash?.r).toBeLessThan(a?.flash?.r ?? 0);
    expect(b?.flash?.a).toBeLessThan(a?.flash?.a ?? 0);
    expect(rollImpact(0, 0, 0, 1, false)?.flash).toBeUndefined();
    expect(Math.min(...(a?.shards.map((s) => s.r) ?? [0]))).toBeGreaterThanOrEqual(6);
  });
  it('reduced motion holds still: same shapes at any age', () => {
    expect(hurlImpact(5, 5, 1, 1, true)).toEqual(hurlImpact(5, 5, 1, 12, true));
  });
  describe('paintRockHit', () => {
    const paint = (f: NonNullable<ReturnType<typeof hurlImpact>>) => {
      const g = recordGfx();
      const glow = recordGfx();
      paintRockHit(g.gfx, glow.gfx, f);
      return { g: g.calls, glow: glow.calls };
    };
    const count = (c: { fn: string }[], fn: string) => c.filter((x) => x.fn === fn).length;

    it('fills and outlines every shard as a closed polygon', () => {
      const f = hurlImpact(0, 0, 0, 1, false);
      if (!f) throw new Error('no fx');
      const { g } = paint(f);
      expect(f.shards).toHaveLength(16);
      expect(count(g, 'fillPoints')).toBe(16);
      expect(count(g, 'strokePoints')).toBe(16);
      for (const c of g.filter((x) => x.fn === 'fillPoints' || x.fn === 'strokePoints')) expect(c.args[1]).toBe(true);
    });
    it('draws the ground ring twice on gfx at 0.7 of the ring radius high', () => {
      const f = hurlImpact(0, 0, 0, 1, false);
      if (!f) throw new Error('no fx');
      const ell = paint(f).g.filter((x) => x.fn === 'strokeEllipse');
      expect(ell).toHaveLength(2);
      for (const e of ell) expect(e.args).toEqual([f.ring.x, f.ring.y, f.ring.r * 2, f.ring.r * 0.7]);
    });
    it('puts two circles per dust mote on glow, and the flash circle on gfx only when set', () => {
      const f = hurlImpact(0, 0, 0, 1, false);
      const r = rollImpact(0, 0, 0, 1, false);
      if (!f || !r) throw new Error('no fx');
      const a = paint(f);
      expect(count(a.glow, 'fillCircle')).toBe(2 * f.dust.length);
      expect(count(a.g, 'fillCircle')).toBe(1);
      expect(a.g.find((x) => x.fn === 'fillCircle')?.args).toEqual([f.flash?.x, f.flash?.y, f.flash?.r]);
      const b = paint(r);
      expect(count(b.glow, 'fillCircle')).toBe(2 * r.dust.length);
      expect(count(b.g, 'fillCircle')).toBe(0);
    });
  });
});

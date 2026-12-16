import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { embers, glowPair, gradeRgba, hash01, mute, paintEmbers, softFill, softStroke, toPts } from './grim-fx';
import { recordGfx, type GfxCall } from './record-gfx-testkit';

describe('grim fx helpers', () => {
  it('mute desaturates and darkens, keeping the colour channels ordered', () => {
    const m = mute(0xff7a1a);
    expect((m >> 16) & 255).toBeLessThan(0xff);
    expect((m >> 16) & 255).toBeGreaterThan(m & 255);
    expect(mute(0x808080, 0.6, 1)).toBe(0x808080);
  });
  it('hash01 is deterministic and in range', () => {
    for (let i = 0; i < 50; i++) {
      expect(hash01(i, 3)).toBe(hash01(i, 3));
      expect(hash01(i, 3)).toBeGreaterThanOrEqual(0);
      expect(hash01(i, 3)).toBeLessThan(1);
    }
    expect(new Set(Array.from({ length: 50 }, (_, i) => hash01(i, 3))).size).toBe(50);
  });
  it('embers drift with age, but hold still (and visible) under reduced motion', () => {
    expect(embers(0, 0, 100, 3, false, 10)).not.toEqual(embers(0, 0, 100, 30, false, 10));
    expect(embers(0, 0, 100, 3, true, 10)).toEqual(embers(0, 0, 100, 30, true, 10));
    expect(embers(0, 0, 100, 3, true, 10).some((e) => e.a > 0.3)).toBe(true);
  });
  it('gradeRgba desaturates and darkens pixels, keeps alpha, and is deterministic', () => {
    const a = [255, 40, 10, 200, 10, 200, 40, 255];
    const b = [...a];
    gradeRgba(a);
    gradeRgba(b);
    expect(a).toEqual(b);
    expect(a[3]).toBe(200);
    expect(a[7]).toBe(255);
    const spread = (i: number): number => Math.max(a[i] ?? 0, a[i + 1] ?? 0, a[i + 2] ?? 0) - Math.min(a[i] ?? 0, a[i + 1] ?? 0, a[i + 2] ?? 0);
    expect(spread(0)).toBeLessThan(255 - 10);
    expect(spread(0)).toBeLessThan(150);
    expect(a[0] ?? 0).toBeLessThan(255);
  });

  describe('toPts, glowPair, softFill', () => {
    const fake = (): { g: Phaser.GameObjects.Graphics; calls: GfxCall[] } => {
      const { gfx, calls } = recordGfx();
      return { g: gfx, calls };
    };

    it('toPts pairs numbers and drops a trailing odd value', () => {
      expect(toPts([1, 2, 3, 4])).toEqual([{ x: 1, y: 2 }, { x: 3, y: 4 }]);
      expect(toPts([1, 2, 3])).toEqual([{ x: 1, y: 2 }]);
      expect(toPts([5])).toEqual([]);
      expect(toPts([])).toEqual([]);
    });
    it('glowPair sets additive blend on the glow only and returns both', () => {
      const u = fake();
      const w = fake();
      const r = glowPair(u.g, w.g);
      expect(r.under).toBe(u.g);
      expect(r.glow).toBe(w.g);
      expect(w.calls).toEqual([{ fn: 'setBlendMode', args: [1] }]);
      expect(u.calls).toEqual([]);
    });
    it('softFill stacks 4 closed layers, the last at 0.34 scale with alpha 0.07 x alpha', () => {
      const { g, calls } = fake();
      softFill(g, [0, 0, 10, 0, 10, 10, 0, 10], 0xabcdef, 0.5);
      const styles = calls.filter((c) => c.fn === 'fillStyle');
      const fills = calls.filter((c) => c.fn === 'fillPoints');
      expect(fills).toHaveLength(4);
      expect(styles).toHaveLength(4);
      for (const s of styles) {
        expect(s.args[0]).toBe(0xabcdef);
        expect(s.args[1]).toBeCloseTo(0.035, 10);
      }
      for (const f of fills) expect(f.args[1]).toBe(true);
      // centre (5,5); scale 1 keeps the corners, 0.34 pulls them to 5 +- 1.7
      expect((fills[0]?.args[0] as { x: number; y: number }[])[0]).toEqual({ x: 0, y: 0 });
      const last = fills[3]?.args[0] as { x: number; y: number }[];
      expect(last).toHaveLength(4);
      expect(last[0]?.x).toBeCloseTo(3.3, 10);
      expect(last[0]?.y).toBeCloseTo(3.3, 10);
      expect(last[2]?.x).toBeCloseTo(6.7, 10);
    });
  });
});

describe('softStroke and paintEmbers', () => {
  const pts = toPts([0, 0, 10, 0, 10, 10]);
  const strokeRun = (closed: boolean, alpha: number, scale?: number): { under: GfxCall<number>[]; glow: GfxCall<number>[] } => {
    const u = recordGfx<number>();
    const g = recordGfx<number>();
    softStroke({ under: u.gfx, glow: g.gfx }, pts, closed, 0xff7a1a, alpha, scale);
    return { under: u.calls, glow: g.calls };
  };
  const styles = (c: GfxCall<number>[]): number[][] => c.filter((x) => x.fn === 'lineStyle').map((x) => x.args);

  it('softStroke draws 2 black passes under and 4 colour passes in glow, each followed by strokePoints', () => {
    const { under, glow } = strokeRun(true, 1);
    expect(under.map((c) => c.fn)).toEqual(['lineStyle', 'strokePoints', 'lineStyle', 'strokePoints']);
    expect(glow.map((c) => c.fn)).toEqual(Array(4).fill(['lineStyle', 'strokePoints']).flat());
    expect(styles(under).map((a) => a[1])).toEqual([0, 0]);
    expect(styles(glow).slice(0, 3).map((a) => a[1])).toEqual([0xff7a1a, 0xff7a1a, 0xff7a1a]);
    const core = styles(glow)[3]?.[1] ?? 0;
    expect(core).toBe(mute(0xff7a1a, 0.5, 1.15));
    expect(core).not.toBe(0xffffff);
  });
  it('softStroke widths scale with scale (default 1) and alphas with alpha', () => {
    expect(styles(strokeRun(false, 1).under).map((a) => a[0])).toEqual([14, 6]);
    const s = strokeRun(false, 1, 2);
    expect(styles(s.under).map((a) => a[0])).toEqual([28, 12]);
    expect(styles(s.glow).map((a) => a[0])).toEqual([32, 18, 8, 3]);
    const full = styles(strokeRun(false, 1).glow).map((a) => a[2] ?? 0);
    const half = styles(strokeRun(false, 0.5).glow).map((a) => a[2] ?? 0);
    half.forEach((v, i) => { expect(v).toBeCloseTo((full[i] ?? 0) / 2, 10); });
    expect(styles(strokeRun(false, 1).under).map((a) => a[2])).toEqual([0.16, 0.2]);
  });
  it('softStroke passes the closed flag and the points to every strokePoints', () => {
    for (const closed of [true, false]) {
      const { under, glow } = strokeRun(closed, 1);
      const strokes = [...under, ...glow].filter((c) => c.fn === 'strokePoints');
      expect(strokes).toHaveLength(6);
      for (const c of strokes) expect(c.args).toEqual([pts, closed]);
    }
  });

  it('paintEmbers draws a faint halo circle at 2.2r then a core circle at r per ember', () => {
    const { gfx, calls } = recordGfx<number>();
    paintEmbers(gfx, [{ x: 1, y: 2, r: 5, a: 0.8 }, { x: 3, y: 4, r: 2, a: 0.5 }], 0x6aa0a8, 0.5);
    const circles = calls.filter((c) => c.fn === 'fillCircle').map((c) => c.args);
    expect(circles).toEqual([[1, 2, 11], [1, 2, 5], [3, 4, 4.4], [3, 4, 2]]);
    const fills = calls.filter((c) => c.fn === 'fillStyle').map((c) => c.args);
    expect(fills).toHaveLength(4);
    expect(fills[0]).toEqual([0x6aa0a8, 0.8 * 0.5 * 0.5]);
    expect(fills[1]).toEqual([mute(0x6aa0a8, 0.5, 1.2), 0.8 * 0.5]);
  });
  it('paintEmbers with an empty list makes no calls', () => {
    const { gfx, calls } = recordGfx<number>();
    paintEmbers(gfx, [], 0xffffff, 1);
    expect(calls).toEqual([]);
  });
});

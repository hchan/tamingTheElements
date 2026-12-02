import { describe, expect, it } from 'vitest';
import { embers, glowPair, gradeRgba, hash01, mute, softFill, toPts } from './grim-fx';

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
    type Call = { op: string; args: unknown[] };
    const fake = (): { g: never; calls: Call[] } => {
      const calls: Call[] = [];
      const g: Record<string, unknown> = {};
      for (const op of ['fillStyle', 'fillPoints', 'setBlendMode']) {
        g[op] = (...args: unknown[]): unknown => {
          calls.push({ op, args });
          return g;
        };
      }
      return { g: g as never, calls };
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
      expect(r).toEqual({ under: u.g, glow: w.g });
      expect(w.calls).toEqual([{ op: 'setBlendMode', args: [1] }]);
      expect(u.calls).toEqual([]);
    });
    it('softFill stacks 4 closed layers, the last at 0.34 scale with alpha 0.07 x alpha', () => {
      const { g, calls } = fake();
      softFill(g, [0, 0, 10, 0, 10, 10, 0, 10], 0xabcdef, 0.5);
      const styles = calls.filter((c) => c.op === 'fillStyle');
      const fills = calls.filter((c) => c.op === 'fillPoints');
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

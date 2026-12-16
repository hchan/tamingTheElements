import { describe, expect, it } from 'vitest';
import { CC_LINE_STRIDE, CC_TIER_CAPS, CcLineKind, addOrbit, ccParts, makeCcOut } from './cc-fx-parts';
import { CC_FRAMES, CC_PRIORITY, MAX_CC_PARTS_TOTAL, MAX_CC_SEGS_TOTAL, ccReleaseParts, ccSuppress, releaseTicks, type CcKind } from './cc-fx';

const BOX = { x: 100, y: 100, w: 60, h: 90 };
const orbit = (n: number, t: number, cap = 24, out = makeCcOut()) => {
  addOrbit(out, cap, 0, 0, 50, 10, 4, n, t, 10, 1, 'mote', 0xffffff);
  return out;
};

describe('addOrbit', () => {
  it('writes n parts, splitting near (front) and far (behind) halves', () => {
    const out = orbit(6, 0);
    expect(out.nParts).toBe(6);
    const parts = out.parts.slice(0, 6);
    expect(parts.filter((p) => p.front)).toHaveLength(3);
    expect(parts.filter((p) => p.behind)).toHaveLength(3);
    for (const p of parts) expect(p.front).not.toBe(p.behind);
  });

  it('near parts are lower, bigger and brighter than far parts', () => {
    const parts = orbit(8, 0).parts.slice(0, 8);
    const near = parts.filter((p) => p.front);
    const far = parts.filter((p) => p.behind);
    expect(Math.min(...near.map((p) => p.y))).toBeGreaterThan(Math.max(...far.map((p) => p.y)) - 1e-6);
    expect(Math.min(...near.map((p) => p.size))).toBeGreaterThan(Math.max(...far.map((p) => p.size)) - 2);
    for (const p of parts) {
      expect(p.size).toBeGreaterThanOrEqual(10 * 0.85 - 1e-6);
      expect(p.size).toBeLessThanOrEqual(10 * 1.1 + 1e-6);
      expect(p.alpha).toBeGreaterThanOrEqual(0.65 - 1e-6);
      expect(p.alpha).toBeLessThanOrEqual(1 + 1e-6);
    }
    expect(Math.max(...near.map((p) => p.alpha))).toBeGreaterThan(Math.max(...far.map((p) => p.alpha)));
    // the full swing is used: far-most parts are small and dim, near-most big and bright
    expect(Math.min(...parts.map((p) => p.size))).toBeLessThan(9.5);
    expect(Math.max(...parts.map((p) => p.size))).toBeGreaterThan(10.5);
    expect(Math.min(...parts.map((p) => p.alpha))).toBeLessThan(0.75);
  });

  it('stays inside the ellipse extent and is periodic in t', () => {
    const a = orbit(5, 0.3).parts.slice(0, 5);
    const b = orbit(5, 1.3).parts.slice(0, 5);
    a.forEach((p, i) => {
      expect(Math.abs(p.x)).toBeLessThanOrEqual(50 + 1e-6);
      expect((b[i] as typeof p).x).toBeCloseTo(p.x, 4);
      expect((b[i] as typeof p).y).toBeCloseTo(p.y, 4);
    });
  });

  it('moves the orbit part when t advances', () => {
    expect(orbit(4, 0).parts[0]?.x).not.toBeCloseTo(orbit(4, 0.1).parts[0]?.x as number, 3);
  });

  it('respects the cap and the buffer length', () => {
    expect(orbit(10, 0, 3).nParts).toBe(3);
    expect(orbit(10, 0, 24, makeCcOut(2, 0)).nParts).toBe(2);
  });
});

describe('CC_LINE_STRIDE', () => {
  it('is 6 (x1, y1, x2, y2, alpha, kind) and sizes the line buffer', () => {
    expect(CC_LINE_STRIDE).toBe(6);
    expect(makeCcOut(1, 5).lines.length).toBe(5 * CC_LINE_STRIDE);
  });

  it('lays each segment out at nSegs * stride with kind in the last slot', () => {
    const out = makeCcOut();
    ccParts('silenced', BOX, 0, 0, false, 'full', 0, out);
    expect(out.nSegs).toBeGreaterThan(2);
    const cx = BOX.x + BOX.w / 2;
    // the last segment is the single gyre slash (alpha 1)
    const o = (out.nSegs - 1) * CC_LINE_STRIDE;
    expect(out.lines[o + 4]).toBe(1);
    expect(out.lines[o + 5]).toBe(CcLineKind.gyre);
    expect(out.lines[o]).toBeLessThan(cx);
    expect(out.lines[o + 2]).toBeGreaterThan(cx);
    // the slashes just before it are scuffs
    expect(out.lines[o - CC_LINE_STRIDE + 5]).toBe(CcLineKind.scuff);
  });

  it('stops adding segments at the line buffer end', () => {
    const out = makeCcOut(4, 3);
    ccParts('downed', BOX, 0, 0, false, 'full', 0, out);
    expect(out.nSegs).toBe(3);
  });

  it('min tier has no segments', () => {
    expect(CC_TIER_CAPS.min.segs).toBe(0);
    const out = makeCcOut();
    ccParts('silenced', BOX, 0, 0, false, 'min', 0, out);
    expect(out.nSegs).toBe(0);
  });
});

describe('ccParts', () => {
  const kinds: CcKind[] = [...CC_PRIORITY];
  it('reduced motion gives identical parts at any age', () => {
    for (const k of kinds) {
      const a = makeCcOut();
      const b = makeCcOut();
      const na = ccParts(k, BOX, 3, 40, true, 'full', 7, a);
      const nb = ccParts(k, BOX, 300, 40, true, 'full', 7, b);
      expect(na).toBe(nb);
      expect(JSON.stringify(a.parts.slice(0, na))).toBe(JSON.stringify(b.parts.slice(0, nb)));
      expect(a.nSegs).toBe(b.nSegs);
      expect(Array.from(a.lines.slice(0, a.nSegs * 6))).toEqual(Array.from(b.lines.slice(0, b.nSegs * 6)));
    }
  });
  it('animates when motion is allowed', () => {
    const a = makeCcOut();
    const b = makeCcOut();
    ccParts('gust', BOX, 3, 40, false, 'full', 1, a);
    ccParts('gust', BOX, 20, 40, false, 'full', 1, b);
    expect(a.nSegs).toBeGreaterThan(0);
    expect(Array.from(a.lines.slice(0, 12))).not.toEqual(Array.from(b.lines.slice(0, 12)));
  });
  it('uses only known shapes and finite values', () => {
    for (const k of kinds) {
      const o = makeCcOut();
      const n = ccParts(k, BOX, 11, 30, false, 'full', 3, o);
      for (let i = 0; i < n; i++) {
        const p = o.parts[i];
        expect(CC_FRAMES).toContain(p?.frame);
        expect([p?.x, p?.y, p?.size, p?.alpha, p?.rot].every((v) => Number.isFinite(v))).toBe(true);
      }
      for (let i = 0; i < o.nSegs * 6; i++) expect(Number.isFinite(o.lines[i])).toBe(true);
    }
  });
  it('only long stuns show motes', () => {
    const o = makeCcOut();
    expect(ccParts('reel', BOX, 0, 26, false, 'full', 0, o)).toBe(0);
    expect(ccParts('reel', BOX, 0, 30, false, 'full', 0, o)).toBe(4);
    expect(ccParts('none', BOX, 0, 40, false, 'full', 0, o)).toBe(0);
  });
  describe('body cue per kind (qa-r57)', () => {
    const headY = BOX.y + BOX.h * 0.12;
    it('mired hangs globs at head height, also in reduced motion', () => {
      for (const reduced of [false, true]) {
        const o = makeCcOut();
        const n = ccParts('mired', BOX, 9, 30, reduced, 'full', 1, o);
        const heads = o.parts.slice(0, n).filter((p) => p.frame === 'glob' && p.y < headY + BOX.h * 0.2);
        expect(heads.length).toBe(3);
        expect(heads.every((p) => p.front && p.alpha >= 0.6)).toBe(true);
      }
    });
    it('a long stun adds a halo ring over the head with big stars, also in reduced motion', () => {
      for (const reduced of [false, true]) {
        const o = makeCcOut();
        const n = ccParts('reel', BOX, 4, 40, reduced, 'full', 0, o);
        expect(n).toBe(4);
        expect(o.nSegs).toBe(12);
        expect(o.parts[0]?.size ?? 0).toBeGreaterThan(BOX.w * 0.18 * 1.2);
      }
    });
  });
  describe('stun orbit', () => {
    const count = (o: ReturnType<typeof makeCcOut>, n: number): { back: number; front: number } => {
      let back = 0;
      let front = 0;
      for (let i = 0; i < n; i++) {
        const p = o.parts[i];
        if (p?.behind) back++;
        else if (p?.front) front++;
      }
      return { back, front };
    };
    it('always has parts behind and in front of the head while it turns', () => {
      const o = makeCcOut();
      for (let t = 0; t <= 120; t += 0.5) {
        const n = ccParts('reel', BOX, t, 60, false, 'full', 0, o);
        const c = count(o, n);
        expect(c.back).toBeGreaterThanOrEqual(1);
        expect(c.front).toBeGreaterThanOrEqual(1);
        expect(c.back + c.front).toBe(4);
      }
    });
    it('reduced motion is still: 2 behind and 2 in front at mirrored x', () => {
      const o = makeCcOut();
      const n = ccParts('reel', BOX, 25, 60, true, 'full', 0, o);
      expect(count(o, n)).toEqual({ back: 2, front: 2 });
      const front = o.parts.slice(0, n).filter((p) => p.front).map((p) => p.x - (BOX.x + BOX.w / 2)).sort((a, b) => a - b);
      expect((front[0] ?? 0) + (front[1] ?? 0)).toBeCloseTo(0, 5);
      const again = makeCcOut();
      ccParts('reel', BOX, 99, 60, true, 'full', 0, again);
      expect(again.parts.slice(0, n).map((p) => p.x)).toEqual(o.parts.slice(0, n).map((p) => p.x));
    });
    it('near parts are lower, bigger and brighter than far ones', () => {
      const o = makeCcOut();
      const n = ccParts('reel', BOX, 7, 60, false, 'full', 0, o);
      const ps = o.parts.slice(0, n);
      const near = ps.filter((p) => !p.behind);
      const far = ps.filter((p) => p.behind);
      for (const a of near) {
        for (const b of far) {
          expect(a.size).toBeGreaterThan(b.size);
          expect(a.alpha).toBeGreaterThan(b.alpha);
        }
      }
    });
    it('respects the phone and min caps', () => {
      const o = makeCcOut();
      expect(ccParts('reel', BOX, 3, 60, false, 'phone', 0, o)).toBe(4);
      expect(ccParts('reel', BOX, 3, 60, false, 'min', 0, o)).toBe(4);
      const tiny = makeCcOut(2, 0);
      expect(ccParts('reel', BOX, 3, 60, false, 'full', 0, tiny)).toBe(2);
    });
    it('resets the behind flag when a part is reused', () => {
      const o = makeCcOut();
      ccParts('reel', BOX, 0, 60, true, 'full', 0, o);
      const n = ccParts('stagger', BOX, 0, 60, true, 'full', 0, o);
      expect(n).toBeGreaterThan(0);
      expect(o.parts.slice(0, n).every((p) => !p.behind)).toBe(true);
    });
  });
  it('is deterministic and does not allocate or grow its buffers', () => {
    const o = makeCcOut();
    const parts = o.parts;
    const lines = o.lines;
    const len = parts.length;
    const first = ccParts('mired', BOX, 9, 30, false, 'full', 5, o);
    const snap = JSON.stringify(o.parts.slice(0, first));
    for (let i = 0; i < 50; i++) for (const k of kinds) ccParts(k, BOX, i, 30, i % 2 === 0, 'full', i, o);
    expect(ccParts('mired', BOX, 9, 30, false, 'full', 5, o)).toBe(first);
    expect(JSON.stringify(o.parts.slice(0, first))).toBe(snap);
    expect(o.parts).toBe(parts);
    expect(o.lines).toBe(lines);
    expect(o.parts.length).toBe(len);
  });
  it('respects the tier caps, and four heroes fit the frame totals', () => {
    expect(CC_TIER_CAPS.full.parts * 4).toBeLessThanOrEqual(MAX_CC_PARTS_TOTAL);
    expect(CC_TIER_CAPS.full.segs * 4).toBeLessThanOrEqual(MAX_CC_SEGS_TOTAL);
    expect(CC_TIER_CAPS.phone.parts).toBeLessThan(CC_TIER_CAPS.full.parts);
    expect(CC_TIER_CAPS.min.parts).toBeLessThan(CC_TIER_CAPS.phone.parts);
    for (const tier of ['full', 'phone', 'min'] as const) {
      for (const k of kinds) {
        const o = makeCcOut();
        const n = ccParts(k, BOX, 5, 60, false, tier, 2, o);
        expect(n).toBeLessThanOrEqual(CC_TIER_CAPS[tier].parts);
        expect(o.nSegs).toBeLessThanOrEqual(CC_TIER_CAPS[tier].segs);
      }
    }
    const tiny = makeCcOut(2, 3);
    ccParts('mired', BOX, 5, 60, false, 'full', 2, tiny);
    expect(tiny.nParts).toBeLessThanOrEqual(2);
    ccParts('gust', BOX, 5, 60, false, 'full', 2, tiny);
    expect(tiny.nSegs).toBeLessThanOrEqual(3);
  });
});

describe('ccReleaseParts and ccSuppress', () => {
  it('drops globs and flies a gust band off, then ends', () => {
    const o = makeCcOut();
    o.nParts = 0;
    o.nSegs = 0;
    expect(ccReleaseParts('glob', BOX, 2, false, 'full', 1, o)).toBe(2);
    o.nParts = 0;
    ccReleaseParts('unwind', BOX, 2, false, 'full', 1, o);
    expect(o.nSegs).toBeGreaterThan(0);
    o.nParts = 0;
    o.nSegs = 0;
    expect(ccReleaseParts('glob', BOX, releaseTicks('glob', false) + 1, false, 'full', 1, o)).toBe(0);
    expect(ccReleaseParts('none', BOX, 0, false, 'full', 1, o)).toBe(0);
  });
  describe('crack shards', () => {
    const shards = (age: number, reduced: boolean, tier: 'full' | 'phone' | 'min' = 'full') => {
      const o = makeCcOut();
      ccReleaseParts('crack', BOX, age, reduced, tier, 3, o);
      return o;
    };
    it('bursts frost chips both in front of and behind the hero', () => {
      const o = shards(2, false);
      expect(o.nParts).toBe(6);
      const ps = o.parts.slice(0, o.nParts);
      expect(ps.every((p) => p.frame === 'chip')).toBe(true);
      expect(ps.some((p) => p.front && !p.behind)).toBe(true);
      expect(ps.some((p) => p.behind && !p.front)).toBe(true);
    });
    it('near shards drop and grow, far shards rise and shrink', () => {
      const a = shards(0, false).parts.slice(0, 6).map((p) => ({ ...p }));
      const z = shards(releaseTicks('crack', false) - 1, false).parts.slice(0, 6);
      a.forEach((p, i) => {
        const q = z[i] as (typeof z)[number];
        if (p.front) { expect(q.y).toBeGreaterThan(p.y); expect(q.size).toBeGreaterThan(p.size); } else { expect(q.y).toBeLessThan(p.y); expect(q.size).toBeLessThan(p.size); }
        expect(q.alpha).toBeLessThan(p.alpha);
      });
    });
    it('respects each tier cap and leaves nothing after the release', () => {
      for (const tier of ['full', 'phone', 'min'] as const) expect(shards(2, false, tier).nParts).toBeLessThanOrEqual(CC_TIER_CAPS[tier].parts);
      expect(shards(releaseTicks('crack', false), false).nParts).toBe(0);
    });
    it('keeps positions still under reduced motion and fades', () => {
      const a = shards(0, true).parts.slice(0, 6).map((p) => ({ ...p }));
      const z = shards(releaseTicks('crack', true) - 1, true).parts.slice(0, 6);
      a.forEach((p, i) => {
        const q = z[i] as (typeof z)[number];
        expect(q.x).toBe(p.x);
        expect(q.y).toBe(p.y);
        expect(q.alpha).toBeLessThan(p.alpha);
      });
    });
  });
  it('dims or hides the idle auras', () => {
    expect(ccSuppress('none')).toBe(0);
    expect(ccSuppress('reel')).toBe(1);
    expect(ccSuppress('locked')).toBe(2);
  });
});

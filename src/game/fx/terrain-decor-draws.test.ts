import { describe, expect, it } from 'vitest';
import { DECOR_DRAWS, makeDecorKit, type DecorInk } from './terrain-decor-draws';
import { TAU } from './tau';

const INK: DecorInk = { shade: 'S', body: 'B', light: 'L', accent: 'A', edge: 'E' };

/** Minimal 2D context recorder: method calls land in `calls`, style properties in `props`. */
function fakeCtx() {
  const calls: { fn: string; args: unknown[] }[] = [];
  const props: Record<string, unknown> = {};
  const target: Record<string, unknown> = {};
  const ctx = new Proxy(target, {
    get: (_t, key: string) => (key in props ? props[key] : (...args: unknown[]) => { calls.push({ fn: key, args }); }),
    set: (_t, key: string, v) => { props[key] = v; return true; },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, calls, names: () => calls.map((c) => c.fn) };
}

const kit = (u = 2) => {
  const r = fakeCtx();
  return { ...r, k: makeDecorKit(r.ctx, INK, 100, 50, u, (i, n) => (i * 3) % n) };
};

describe('makeDecorKit', () => {
  it('blob fills one ellipse and outlines only when rx is at least 2u', () => {
    const big = kit();
    big.k.blob(1, 2, 4, 3, 0.5, 'F');
    expect(big.names()).toEqual(['beginPath', 'ellipse', 'fill', 'stroke']);
    expect(big.calls[1]?.args).toEqual([1, 2, 4, 3, 0.5, 0, TAU]);
    const small = kit();
    small.k.blob(1, 2, 3.9, 3, 0, 'F');
    expect(small.names()).toEqual(['beginPath', 'ellipse', 'fill']);
  });

  it('poly moves to the first point, lines to the rest, closes, fills and outlines in cell units', () => {
    const { k, calls, names } = kit(2);
    k.poly([[0, 0], [1, 0], [1, 1]], 'F');
    expect(names()).toEqual(['beginPath', 'moveTo', 'lineTo', 'lineTo', 'closePath', 'fill', 'stroke']);
    expect(calls[1]?.args).toEqual([100, 50]);
    expect(calls[3]?.args).toEqual([102, 52]);
  });

  it('line draws an edge pass only for widths of 1.6 or more', () => {
    const thin = kit();
    thin.k.line([[0, 0], [1, 1]], 'C', 1.5);
    expect(thin.names().filter((n) => n === 'stroke')).toHaveLength(1);
    const thick = kit();
    thick.k.line([[0, 0], [1, 1]], 'C', 1.6);
    expect(thick.names().filter((n) => n === 'stroke')).toHaveLength(2);
  });

  it('curve and ring stroke an edge pass then a colour pass (curve skips the edge when thin)', () => {
    const c = kit();
    c.k.curve(0, 0, 1, 1, 2, 2, 'C', 2);
    expect(c.names()).toEqual(['beginPath', 'moveTo', 'quadraticCurveTo', 'stroke', 'beginPath', 'moveTo', 'quadraticCurveTo', 'stroke']);
    const thin = kit();
    thin.k.curve(0, 0, 1, 1, 2, 2, 'C', 1);
    expect(thin.names().filter((n) => n === 'stroke')).toHaveLength(1);
    const r = kit();
    r.k.ring(3, 2, 1, 1, 'C');
    expect(r.names()).toEqual(['beginPath', 'ellipse', 'stroke', 'beginPath', 'ellipse', 'stroke']);
  });

  it('specks draws n blobs, plus a halo blob each when size is under 2', () => {
    const small = kit();
    small.k.specks(4, 5, 5, 'C', 1);
    expect(small.names().filter((n) => n === 'ellipse')).toHaveLength(8);
    const big = kit();
    big.k.specks(4, 5, 5, 'C', 2);
    expect(big.names().filter((n) => n === 'ellipse')).toHaveLength(4);
  });

  it('cluster adds a shadow and a mottle blob per pad only when drop is positive', () => {
    const flat = kit();
    flat.k.cluster(5, 'a', 'b', 2);
    expect(flat.names().filter((n) => n === 'ellipse')).toHaveLength(5);
    const pads = kit();
    pads.k.cluster(5, 'a', 'b', 2, 1);
    expect(pads.names().filter((n) => n === 'ellipse')).toHaveLength(15);
  });
});

describe('DECOR_DRAWS', () => {
  it('has 24 cells: 6 props for each of 4 elements', () => {
    expect(DECOR_DRAWS).toHaveLength(24);
  });

  it('every cell issues drawing calls and stays within the path/fill/stroke API', () => {
    const allowed = new Set(['beginPath', 'closePath', 'moveTo', 'lineTo', 'quadraticCurveTo', 'ellipse', 'fill', 'stroke']);
    DECOR_DRAWS.forEach((draw, i) => {
      const { k, calls } = kit();
      draw(k);
      expect(calls.length, `cell ${String(i)}`).toBeGreaterThan(0);
      for (const c of calls) expect(allowed.has(c.fn), `cell ${String(i)} ${c.fn}`).toBe(true);
    });
  });

  it('is deterministic: two runs record identical call lists', () => {
    for (const draw of DECOR_DRAWS) {
      const a = kit();
      const b = kit();
      draw(a.k);
      draw(b.k);
      expect(a.calls).toEqual(b.calls);
    }
  });

  it('the two wind-scoured and frost air cells set globalAlpha to 0.7', () => {
    for (const idx of [19, 20]) {
      const { k, ctx } = kit();
      DECOR_DRAWS[idx]?.(k);
      expect((ctx as unknown as { globalAlpha: number }).globalAlpha).toBe(0.7);
    }
  });

  it('the cluster-only lily pad cell (water, index 10) draws 7 pads with shadow and mottle', () => {
    const { k, names } = kit();
    DECOR_DRAWS[10]?.(k);
    expect(names().filter((n) => n === 'ellipse')).toHaveLength(21);
  });
});

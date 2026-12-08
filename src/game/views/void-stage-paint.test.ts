import { describe, expect, it } from 'vitest';
import { voidHash as reexported } from './void-stage';
import { glowAt, monolith, poly, voidHash, watcher, type Ctx2D } from './void-stage-paint';

/** Records every method call and every property set on a fake 2D context. */
function fake(): { g: Ctx2D; calls: string[] } {
  const calls: string[] = [];
  const grad = { addColorStop: (o: number, c: string): void => void calls.push(`stop ${String(o)} ${c}`) };
  const target: Record<string, unknown> = {};
  const g = new Proxy(target, {
    get(t, k: string) {
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => grad;
      if (k in t) return t[k];
      return (...a: unknown[]): void => void calls.push(`${k} ${a.map(String).join(',')}`);
    },
    set(t, k: string, v: unknown) {
      t[k] = v;
      calls.push(`set ${k}`);
      return true;
    },
  }) as unknown as Ctx2D;
  return { g, calls };
}

describe('void-stage-paint', () => {
  it('voidHash is deterministic, in [0,1) and re-exported by void-stage', () => {
    expect(reexported).toBe(voidHash);
    expect(voidHash(3, 9)).toBe(voidHash(3, 9));
    expect(voidHash(3, 9)).not.toBe(voidHash(9, 3));
    for (let i = 0; i < 50; i++) expect(voidHash(i, 7)).toBeGreaterThanOrEqual(0);
    for (let i = 0; i < 50; i++) expect(voidHash(i, 7)).toBeLessThan(1);
  });

  it('poly emits one moveTo, the rest lineTo, then closePath', () => {
    const { g, calls } = fake();
    poly(g, [0, 0, 10, 0, 10, 10]);
    expect(calls).toEqual(['beginPath ', 'moveTo 0,0', 'lineTo 10,0', 'lineTo 10,10', 'closePath ']);
  });

  it('glowAt squashes by ry/rx, fades to transparent and fills a 2rx square', () => {
    const { g, calls } = fake();
    glowAt(g, 5, 6, 20, 10, '1,2,3', 0.5);
    expect(calls).toContain('translate 5,6');
    expect(calls).toContain('scale 1,0.5');
    expect(calls).toContain('stop 1 rgba(1,2,3,0)');
    expect(calls).toContain('fillRect -20,-20,40,40');
    expect(calls[0]).toBe('save ');
    expect(calls[calls.length - 1]).toBe('restore ');
  });

  it('watcher paints a charm glow only when lit', () => {
    const dark = fake();
    watcher(dark.g, 10, 50, 1, 0.5, false);
    const lit = fake();
    watcher(lit.g, 10, 50, 1, 0.5, true);
    expect(dark.calls.some((c) => c.startsWith('createRadial') || c.startsWith('translate'))).toBe(false);
    expect(lit.calls).toContain('translate 15,35');
    expect(lit.calls.filter((c) => c.startsWith('arc')).length).toBeGreaterThan(dark.calls.filter((c) => c.startsWith('arc')).length);
  });

  it('monolith draws a rune arc only on tall slabs whose hash passes', () => {
    let seed = 0;
    while (voidHash(seed, 2) <= 0.45) seed++;
    let low = 0;
    while (voidHash(low, 2) > 0.45) low++;
    const arcs = (h: number, s: number): number => {
      const { g, calls } = fake();
      monolith(g, 100, 100, 20, h, 2, s);
      return calls.filter((c) => c.startsWith('arc')).length;
    };
    expect(arcs(60, seed)).toBe(1);
    expect(arcs(30, seed)).toBe(0);
    expect(arcs(60, low)).toBe(0);
  });
});

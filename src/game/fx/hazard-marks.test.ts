import { describe, expect, it } from 'vitest';
import { chevrons, edgeArrows, edgeChevron, rockChevrons, tideCountdown, vChevrons, type Gfx } from './hazard-marks';

type Call = [string, ...number[]];

/** Recording fake for Phaser Graphics: every call is logged as [method, ...args]. */
function fake(): { g: Gfx; calls: Call[] } {
  const calls: Call[] = [];
  const proxy: unknown = new Proxy({}, {
    get: (_t, name: string) => (...args: number[]) => { calls.push([name, ...args]); return proxy; },
  });
  return { g: proxy as Gfx, calls };
}
const count = (calls: Call[], m: string): number => calls.filter((c) => c[0] === m).length;

describe('hazard-marks', () => {
  it('chevrons: returns the mark count, one pass without halo, two with', () => {
    const a = fake();
    const n = chevrons(a.g, 0, 0, 144, 90, 1, 0, 0xffffff, 1);
    expect(n).toBeGreaterThan(0);
    expect(count(a.calls, 'lineBetween')).toBe(n * 2);
    const b = fake();
    expect(chevrons(b.g, 0, 0, 144, 90, 1, 0, 0xffffff, 1, true)).toBe(n);
    expect(count(b.calls, 'lineStyle')).toBe(2);
    expect(count(b.calls, 'lineBetween')).toBe(n * 4);
  });

  it('rockChevrons: always 5 marks over two style passes', () => {
    const { g, calls } = fake();
    expect(rockChevrons(g, 100, 0, 200, 0.5, 0)).toBe(5);
    expect(count(calls, 'lineBetween')).toBe(20);
    expect(calls[0]).toEqual(['lineStyle', 8, 0x0a0806, 0.7 * 0.9]);
  });

  it('vChevrons: up and down mirror vertically', () => {
    const up = fake();
    const dn = fake();
    const n = vChevrons(up.g, 50, 0, 200, true, 0, 0xffffff, 1);
    expect(vChevrons(dn.g, 50, 0, 200, false, 0, 0xffffff, 1)).toBe(n);
    const first = (c: Call[]): number[] => (c.find((x) => x[0] === 'lineBetween') ?? []).slice(1) as number[];
    const [uy1 = 0, uy2 = 0] = [first(up.calls)[1], first(up.calls)[3]];
    expect(uy1).toBeGreaterThan(uy2);
    const [dy1 = 0, dy2 = 0] = [first(dn.calls)[1], first(dn.calls)[3]];
    expect(dy1).toBeLessThan(dy2);
  });

  it('edgeArrows: calm draws 1 row per side, otherwise 3', () => {
    const calm = fake();
    edgeArrows(calm.g, 0, 0, 400, 300, 1, 0xffffff, 1, true);
    const full = fake();
    edgeArrows(full.g, 0, 0, 400, 300, 1, 0xffffff, 1);
    expect(count(calm.calls, 'lineBetween')).toBe(2 * 1 * 2 * 2);
    expect(count(full.calls, 'lineBetween')).toBe(2 * 3 * 2 * 2);
  });

  it('tideCountdown: bar fills from the upwind edge toward dir', () => {
    const r = fake();
    tideCountdown(r.g, 0, 0, 380, 100, 1, 0.5, 0xff, 1);
    expect(r.calls.filter((c) => c[0] === 'fillRect')[1]).toEqual(['fillRect', 90, 42, 100, 16]);
    const l = fake();
    tideCountdown(l.g, 0, 0, 380, 100, -1, 0.5, 0xff, 1);
    expect(l.calls.filter((c) => c[0] === 'fillRect')[1]).toEqual(['fillRect', 190, 42, 100, 16]);
  });

  it('edgeChevron: left cue anchors on the view left edge, two chevrons x two passes', () => {
    const { g, calls } = fake();
    edgeChevron(g, { x: 100, y: 0, width: 800, height: 600 }, { side: 'left', pos: 300 }, 0xffffff, 1);
    expect(count(calls, 'lineBetween')).toBe(8);
    expect((calls.find((c) => c[0] === 'lineBetween') ?? [])[3]).toBe(110);
  });
});

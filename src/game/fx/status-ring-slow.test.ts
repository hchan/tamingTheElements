import { describe, expect, it } from 'vitest';
import { SLOW_PLATE, SLOW_WATER, slowPlateExtras, type Add, type Arc, type Mote, type Px } from './status-ring-slow';
import * as ring from './status-ring';

interface Rec {
  pts: readonly number[];
  color: number;
  fill: boolean;
}

function run(water: boolean, reduced = true): { segs: Rec[]; motes: number } {
  const segs: Rec[] = [];
  let motes = 0;
  const rx = 30;
  const ry = 8;
  const px: Px = (ang, k = 1) => [Math.cos(ang) * rx * k, Math.sin(ang) * ry * k];
  const arc: Arc = (a0, a1, n, k = 1) => {
    const o: number[] = [];
    for (let i = 0; i <= n; i++) o.push(...px(a0 + ((a1 - a0) * i) / n, k));
    return o;
  };
  const add: Add = (pts, _ang, color, _al, _w, fill = false) => { segs.push({ pts, color, fill }); };
  const mote: Mote = () => { motes++; };
  slowPlateExtras({ px, arc, add, mote, t: 0, reduced, rx, ry, cx: 0, cy: 0, water, id: 3 });
  return { segs, motes };
}

describe('status-ring-slow', () => {
  it('re-exports the plate palettes from status-ring', () => {
    expect(ring.SLOW_PLATE).toBe(SLOW_PLATE);
    expect(ring.SLOW_WATER).toBe(SLOW_WATER);
  });
  it('cold plate: frosted fill first, three tick strokes plus three motes, droplet glyph last', () => {
    const { segs, motes } = run(false);
    expect(segs[0]).toMatchObject({ color: SLOW_PLATE.fill, fill: true });
    expect(motes).toBe(3);
    expect(segs[segs.length - 1]?.color).toBe(SLOW_PLATE.glyph);
  });
  it('water plate: brass fill, 12 ticks, no motes', () => {
    const { segs, motes } = run(true);
    expect(segs[0]).toMatchObject({ color: SLOW_WATER.fill, fill: true });
    expect(segs.filter((s) => s.color === SLOW_WATER.tick)).toHaveLength(12);
    expect(motes).toBe(0);
  });
});

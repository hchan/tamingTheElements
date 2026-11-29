import { describe, expect, it } from 'vitest';
import type { RenderProjectile } from '@core/index';
import { PoseProjectiles } from './pose-projectiles';
import { PoseClock, SLOTS } from './pose-layer-types';
import type { GhostPool } from './pose-ghosts';
import type { PoseVfx } from './pose-vfx';

class FakeNode {
  x = 10;
  y = 20;
  angle = 0;
  alpha = 1;
  scaleX = 1;
  scaleY = 1;
  displayWidth = 40;
  displayHeight = 30;
  texture = { key: 'tex' };
  frame = { name: 'f0' };
  setAngle(a: number): this { this.angle = a; return this; }
  setScale(x: number, y: number): this { this.scaleX = x; this.scaleY = y; return this; }
  setPosition(x: number, y: number): this { this.x = x; this.y = y; return this; }
  setAlpha(a: number): this { this.alpha = a; return this; }
}

function rig(arcade = false) {
  const clk = new PoseClock();
  clk.arcade = arcade;
  const views = new Map<number, { image: FakeNode; glow: FakeNode }>();
  const calls: string[] = [];
  const ghosts = { fadeProjectile: (...a: unknown[]) => calls.push(`ghost:${String(a[0])}:${String(a[4])}`) };
  const vfx = { trail: () => calls.push('trail'), impact: () => calls.push('impact') };
  const casts: number[] = [];
  const pp = new PoseProjectiles(
    clk,
    (id) => views.get(id) as never,
    vfx as unknown as PoseVfx,
    ghosts as unknown as GhostPool,
    (p) => { casts.push(p.id); return 2; },
  );
  const view = (id: number): { image: FakeNode; glow: FakeNode } => {
    const v = { image: new FakeNode(), glow: new FakeNode() };
    views.set(id, v);
    return v;
  };
  return { clk, pp, view, calls, casts };
}
const proj = (id: number, sprite = 'bolt'): RenderProjectile => ({ id, sprite, alphaPm: 1000 }) as unknown as RenderProjectile;

describe('PoseProjectiles', () => {
  it('ignores a projectile with no view', () => {
    const { pp, calls } = rig(true);
    pp.update(proj(1));
    pp.endFrame();
    expect(calls).toEqual([]);
  });

  it('spawn ease-in: first frame is scaled to 0.6 and alpha floored at 0.55', () => {
    const { clk, pp, view } = rig();
    const v = view(3);
    clk.animMs = 0;
    pp.update(proj(3));
    expect(v.image.scaleX).toBeCloseTo(0.6);
    expect(v.glow.scaleY).toBeCloseTo(0.6);
    expect(v.image.alpha).toBeCloseTo(0.55);
  });

  it('after the 60 ms spawn window the scale and alpha are untouched', () => {
    const { clk, pp, view } = rig();
    const v = view(3);
    pp.update(proj(3));
    v.image.setScale(1, 1).setAlpha(1);
    clk.animMs = 60;
    clk.frameNo++;
    pp.update(proj(3));
    expect(v.image.scaleX).toBeCloseTo(1);
    expect(v.image.alpha).toBe(1);
  });

  it('reduced motion skips the grow-in', () => {
    const { clk, pp, view } = rig();
    clk.reduced = true;
    const v = view(3);
    pp.update(proj(3));
    expect(v.image.scaleX).toBe(1);
  });

  it('retires an undrawn slot to a bolt ghost, and only once', () => {
    const { clk, pp, view, calls } = rig();
    view(5);
    pp.update(proj(5));
    pp.endFrame();
    expect(calls).toEqual([]);
    clk.frameNo++;
    pp.endFrame();
    pp.endFrame();
    expect(calls).toEqual(['ghost:false:tex']);
  });

  it('tornado column gets a column ghost and no impact burst in arcade', () => {
    const { clk, pp, view, calls } = rig(true);
    view(7);
    pp.update(proj(7, 'tornado'));
    clk.frameNo++;
    pp.endFrame();
    expect(calls).toContain('ghost:true:tex');
    expect(calls).not.toContain('impact');
  });

  it('arcade: onCast once, trail every frame; a non-column retire fires impact before the ghost', () => {
    const { clk, pp, view, calls, casts } = rig(true);
    view(9);
    pp.update(proj(9));
    clk.frameNo++;
    clk.animMs += 20;
    pp.update(proj(9));
    expect(casts).toEqual([9]);
    expect(calls.filter((c) => c === 'trail')).toHaveLength(2);
    clk.frameNo++;
    pp.endFrame();
    expect(calls.slice(-2)).toEqual(['impact', 'ghost:false:tex']);
  });

  it('non-arcade never calls onCast, trail or impact', () => {
    const { clk, pp, view, calls, casts } = rig(false);
    view(1);
    pp.update(proj(1));
    clk.frameNo++;
    pp.endFrame();
    expect(casts).toEqual([]);
    expect(calls).toEqual(['ghost:false:tex']);
  });

  it('eases rotation along the shortest arc across the +-180 wrap', () => {
    const { clk, pp, view } = rig();
    const v = view(2);
    v.image.angle = 170;
    pp.update(proj(2));
    v.image.angle = -170;
    clk.dt = 20;
    clk.frameNo++;
    pp.update(proj(2));
    // 170 -> -170 is a +20 arc: the result stays above 170 rather than swinging back through 0.
    expect(v.image.angle).toBeGreaterThan(170);
  });

  it('slots collide by id & (SLOTS-1): a new id in the same slot restarts the spawn', () => {
    const { clk, pp, view } = rig();
    view(1);
    const v2 = view(1 + SLOTS);
    pp.update(proj(1));
    clk.animMs = 500;
    clk.frameNo++;
    pp.update(proj(1 + SLOTS));
    expect(v2.image.scaleX).toBeCloseTo(0.6);
  });
});

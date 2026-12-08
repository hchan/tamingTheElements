import { describe, expect, it } from 'vitest';
import type { RenderProjectile } from '@core/index';
import { PoseProjectiles, SPAWN_ALPHA_FLOOR, SPAWN_FROM } from './pose-projectiles';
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
  const ghostAlphas: number[] = [];
  const ghosts = {
    fadeProjectile: (...a: unknown[]) => {
      ghostAlphas.push(a[3] as number);
      calls.push(`ghost:${String(a[0])}:${String(a[4])}`);
    },
  };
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
  return { clk, pp, view, calls, casts, ghostAlphas };
}
const proj = (id: number, sprite = 'bolt', alphaPm = 1000): RenderProjectile => ({ id, sprite, alphaPm }) as unknown as RenderProjectile;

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
    expect(v.image.scaleX).toBeCloseTo(SPAWN_FROM);
    expect(v.glow.scaleY).toBeCloseTo(SPAWN_FROM);
    expect(v.image.alpha).toBeCloseTo(SPAWN_ALPHA_FLOOR);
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
    expect(v2.image.scaleX).toBeCloseTo(SPAWN_FROM);
  });

  describe('tornado column envelope', () => {
    const at = (ageMs: number, reduced = false) => {
      const { clk, pp, view } = rig();
      clk.reduced = reduced;
      const v = view(7);
      clk.animMs = 0;
      pp.update(proj(7, 'tornado'));
      v.image.setScale(1, 1).setAlpha(1).setPosition(10, 20);
      v.glow.setScale(1, 1).setAlpha(1);
      clk.animMs = ageMs;
      clk.frameNo++;
      pp.update(proj(7, 'tornado'));
      return v;
    };

    it('start: scaleY 0.2, alpha 0, base pinned by lifting y', () => {
      const v = at(0);
      expect(v.image.scaleX).toBe(1);
      expect(v.image.scaleY).toBeCloseTo(0.2);
      expect(v.image.alpha).toBeCloseTo(0);
      expect(v.image.y).toBeCloseTo(20 + (0.8 * 30) / 2);
      expect(v.glow.scaleY).toBeCloseTo(0.2);
    });

    it('middle of the grow-in: scaleY 0.6, alpha 0.5', () => {
      const v = at(125);
      expect(v.image.scaleY).toBeCloseTo(0.6);
      expect(v.image.alpha).toBeCloseTo(0.5);
      expect(v.image.y).toBeCloseTo(20 + (0.4 * 30) / 2);
    });

    it('end of the grow-in: full size, no lift', () => {
      const v = at(250);
      expect(v.image.scaleY).toBeCloseTo(1);
      expect(v.image.alpha).toBeCloseTo(1);
      expect(v.image.y).toBeCloseTo(20);
    });

    it('reduced motion keeps scaleY 1 and only fades alpha', () => {
      const v = at(0, true);
      expect(v.image.scaleY).toBe(1);
      expect(v.image.alpha).toBeCloseTo(0);
      expect(v.image.y).toBe(20);
    });
  });

  describe('ghost alpha from alphaPm', () => {
    it.each([[0, 0], [500, 0.5], [1000, 1]])('alphaPm %i fades the ghost from %f', (pm, want) => {
      const { clk, pp, view, ghostAlphas } = rig();
      view(4);
      pp.update(proj(4, 'bolt', pm));
      clk.frameNo++;
      pp.endFrame();
      expect(ghostAlphas).toEqual([want]);
    });

    it('uses the last drawn alpha', () => {
      const { clk, pp, view, ghostAlphas } = rig();
      view(4);
      pp.update(proj(4, 'bolt', 1000));
      clk.frameNo++;
      pp.update(proj(4, 'bolt', 250));
      clk.frameNo++;
      pp.endFrame();
      expect(ghostAlphas).toEqual([0.25]);
    });
  });
});

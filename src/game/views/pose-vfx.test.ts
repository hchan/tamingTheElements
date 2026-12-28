import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { ELEMENT_FX } from './pose-vfx-math';
import { PoseVfx } from './pose-vfx';
import { MOTE_KEY } from './texture-keys';

/** A chainable fake Image: every setter returns itself, a few values are recorded. */
function fakeImage(): Record<string, unknown> {
  const img: Record<string, unknown> = { visible: false, destroyed: false, alpha: 1, texture: { key: 'k' }, frame: { name: 'f' }, x: 0, y: 0, depth: 1, scaleX: 1, scaleY: 1, rotation: 0, flipX: false };
  img.setVisible = (v: unknown) => {
    img.visible = v;
    return img;
  };
  img.setAlpha = (v: unknown) => {
    img.alpha = v;
    return img;
  };
  for (const n of ['setBlendMode', 'setDepth', 'setTint', 'setPosition', 'setScale', 'setTexture', 'setOrigin', 'setFlipX', 'setRotation']) img[n] = () => img;
  img.destroy = () => {
    img.destroyed = true;
  };
  return img;
}

function make(): { vfx: PoseVfx; images: Record<string, unknown>[] } {
  const images: Record<string, unknown>[] = [];
  const scene = {
    textures: { exists: () => true },
    add: {
      image: () => {
        const i = fakeImage();
        images.push(i);
        return i;
      },
    },
  } as unknown as Phaser.Scene;
  return { vfx: new PoseVfx(scene), images };
}

describe('PoseVfx', () => {
  it('makes the mote texture itself when no classic backdrop did (Arcade), so its effects are not blank', () => {
    const made = new Set(['__DEFAULT']);
    const used: string[] = [];
    const ctx = { createRadialGradient: () => ({ addColorStop: () => undefined }), fillRect: () => undefined };
    const scene = {
      textures: { exists: (k: string) => made.has(k), createCanvas: (k: string) => { made.add(k); return { getContext: () => ctx, refresh: () => undefined }; } },
      add: { image: (_x: number, _y: number, key: string) => { used.push(key); return fakeImage(); } },
    } as unknown as Phaser.Scene;
    new PoseVfx(scene).impact(10, 10, 0, false);
    expect(made).toContain(MOTE_KEY);
    expect(new Set(used)).toEqual(new Set([MOTE_KEY]));
  });

  it('starts idle', () => {
    expect(make().vfx.live).toBe(0);
  });

  it('impact spawns the element burst count and everything expires', () => {
    const { vfx } = make();
    vfx.impact(10, 10, 0, false);
    expect(vfx.live).toBeGreaterThan(0);
    vfx.frame(5000, false);
    expect(vfx.live).toBe(0);
  });

  it('reduced impact is one static flash', () => {
    const { vfx } = make();
    vfx.impact(0, 0, 3, true);
    expect(vfx.live).toBe(1);
    vfx.frame(200, true);
    expect(vfx.live).toBe(0);
  });

  it('dust and afterimage do nothing under reduced motion', () => {
    const { vfx } = make();
    vfx.dust(0, 0, 0, true);
    vfx.afterimage(fakeImage() as unknown as Phaser.GameObjects.Image, 0, true);
    expect(vfx.live).toBe(0);
    vfx.dust(0, 0, 0, false);
    expect(vfx.live).toBe(5);
  });

  it('afterimage lives about 150 ms and pools at six', () => {
    const { vfx } = make();
    const src = fakeImage() as unknown as Phaser.GameObjects.Image;
    for (let i = 0; i < 9; i++) vfx.afterimage(src, 1, false);
    expect(vfx.live).toBe(6);
    vfx.frame(149, false);
    expect(vfx.live).toBe(6);
    vfx.frame(2, false);
    expect(vfx.live).toBe(0);
  });

  it('a charge glows until its time, then a super ends in a ring and burst', () => {
    const { vfx } = make();
    vfx.anchor(2, 0, 0, 10, 10, 0);
    vfx.charge(2, 400, true);
    expect(vfx.live).toBe(1);
    vfx.frame(100, false);
    expect(vfx.live).toBe(2); // glow plus one gathering mote (one per 55 ms)
    vfx.frame(300, false);
    expect(vfx.live).toBeGreaterThan(5); // glow gone, ring and burst present
    vfx.frame(5000, false);
    expect(vfx.live).toBe(0);
  });

  it('a non-super charge leaves no burst; reduced shortens to 150 ms', () => {
    const a = make().vfx;
    a.charge(0, 100, false);
    a.frame(100, false);
    expect(a.live).toBe(0);
    const b = make().vfx;
    b.charge(0, 5000, true);
    b.frame(151, true);
    expect(b.live).toBe(0);
  });

  it('release is a flare but never interrupts a charge', () => {
    const { vfx } = make();
    vfx.release(1);
    vfx.frame(149, false);
    expect(vfx.live).toBe(1);
    vfx.frame(2, false);
    expect(vfx.live).toBe(0);
    vfx.charge(1, 1000, false);
    vfx.release(1);
    vfx.frame(200, false);
    expect(vfx.live).toBe(1);
    vfx.frame(900, false);
    expect(vfx.live).toBe(0);
  });

  it('trail drops a puff per trailGap travelled, none when fresh or reduced', () => {
    const { vfx } = make();
    const gap = ELEMENT_FX.fire.trailGap;
    vfx.trail(0, 0, 0, 0, true, false);
    expect(vfx.live).toBe(0);
    vfx.trail(0, gap * 0.4, 0, 0, false, false);
    expect(vfx.live).toBe(0);
    vfx.trail(0, gap * 1.2, 0, 0, false, false);
    expect(vfx.live).toBe(1);
    const r = make().vfx;
    r.trail(0, 0, 0, 0, true, true);
    r.trail(0, gap * 5, 0, 0, false, true);
    expect(r.live).toBe(0);
  });

  it('the mote pool is fixed at 80', () => {
    const { vfx, images } = make();
    for (let i = 0; i < 40; i++) vfx.impact(0, 0, 0, false);
    expect(vfx.live).toBeLessThanOrEqual(80);
    expect(images.length).toBeLessThanOrEqual(80);
  });

  it('destroy clears and destroys images', () => {
    const { vfx, images } = make();
    vfx.impact(0, 0, 2, false);
    vfx.destroy();
    expect(vfx.live).toBe(0);
    expect(images.every((i) => i.destroyed === true)).toBe(true);
  });
});

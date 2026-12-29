import { describe, expect, it } from 'vitest';
import { COLUMN_FADE_MS } from '../fx/ability-smooth';
import { REDUCED_FADE_MS } from '../fx/motion';
import { GhostPool } from './pose-ghosts';
import { PoseClock } from './pose-layer-types';
import type { SheetBook } from './pose-sheets';
import { FakeImage, rig } from './pose-layer-test-kit';

const noSheets = { has: () => false, frame: () => undefined, texture: (_s: string, p: string) => p } as unknown as SheetBook;

function setup() {
  const r = rig();
  const clk = new PoseClock();
  const pool = new GhostPool(r.scene, clk, noSheets);
  return { r, clk, pool };
}
const snap = (): Float64Array => Float64Array.from([100, 200, 20, 30, 45]);

describe('GhostPool', () => {
  it('starts empty and a projectile fade claims one ghost with the snapshot pose', () => {
    const { r, pool } = setup();
    expect(pool.live).toBe(0);
    pool.fadeProjectile(false, snap(), 0, 0.5, 'k', 'f');
    expect(pool.live).toBe(1);
    const img = r.images[0] as FakeImage;
    expect(img.visible).toBe(true);
    expect(img.texture.key).toBe('k');
    pool.fade();
    expect([img.x, img.y, img.angle, img.depth]).toEqual([100, 200, 45, 1]);
    expect(img.alpha).toBeCloseTo(0.95 * 0.5, 5);
  });

  it('a projectile ghost grows while fading, stays put when reduced, and is freed after 220 ms', () => {
    const { r, clk, pool } = setup();
    pool.fadeProjectile(false, snap(), 0, 1, 'k', 'f');
    const img = r.images[0] as FakeImage;
    clk.animMs = 110;
    pool.fade();
    expect(img.displayWidth).toBeGreaterThan(20);
    expect(img.alpha).toBeLessThan(0.95);
    clk.animMs = 219;
    clk.reduced = true;
    pool.fade();
    expect(img.displayWidth).toBeCloseTo(20, 5);
    clk.animMs = 220;
    pool.fade();
    expect(pool.live).toBe(0);
    expect(img.visible).toBe(false);
  });

  it('a freed ghost is reused and the pool caps at 8 images', () => {
    const { r, clk, pool } = setup();
    for (let i = 0; i < 12; i++) pool.fadeProjectile(false, snap(), 0, 1, 'k', 'f');
    expect(pool.live).toBe(8);
    expect(r.images.length).toBe(8);
    clk.animMs = 1000;
    pool.fade();
    expect(pool.live).toBe(0);
    pool.fadeProjectile(false, snap(), 0, 1, 'k', 'f');
    expect(r.images.length).toBe(8);
  });

  it('a column ghost shrinks toward its base and lasts the column fade (shorter when reduced)', () => {
    const { r, clk, pool } = setup();
    pool.fadeProjectile(true, snap(), 0, 1, 'k', 'f');
    clk.animMs = COLUMN_FADE_MS / 2;
    pool.fade();
    const img = r.images[0] as FakeImage;
    expect(img.displayHeight).toBeLessThan(30);
    expect(pool.live).toBe(1);
    clk.animMs = COLUMN_FADE_MS;
    pool.fade();
    expect(pool.live).toBe(0);

    clk.reduced = true;
    clk.animMs = 5000;
    pool.fadeProjectile(true, snap(), 0, 1, 'k', 'f');
    clk.animMs = 5000 + REDUCED_FADE_MS;
    pool.fade();
    expect(pool.live).toBe(0);
  });

  it('a KO ghost pivots on the feet from the base box, falls with the facing, and ends after 700 ms', () => {
    const { r, clk, pool } = setup();
    const src = new FakeImage();
    src.depth = 5;
    src.flipX = true;
    src.texture = { key: 'hero' };
    src.frame = { name: 'ko0' };
    const base = new Float64Array(64 * 4);
    base.set([10, 20, 40, 60], 3 * 4);
    pool.knockOut(src as never, 1, base, 3, 'hero', 0);
    expect(pool.live).toBe(1);
    const g = r.images[0] as FakeImage;
    expect(g.depth).toBeCloseTo(4.8, 5);
    expect(g.texture.key).toBe('hero');
    clk.animMs = 350;
    pool.fade();
    expect(g.angle).toBe(70);
    expect(g.alpha).toBe(1);
    clk.animMs = 699;
    pool.fade();
    expect(pool.live).toBe(1);
    clk.animMs = 700;
    pool.fade();
    expect(pool.live).toBe(0);
  });

  it('a KO ghost of an unflipped hero falls the other way', () => {
    const { r, clk, pool } = setup();
    pool.knockOut(new FakeImage() as never, 0, new Float64Array(256), 0, 'hero', 0);
    clk.animMs = 350;
    pool.fade();
    expect((r.images[0] as FakeImage).angle).toBeLessThan(0);
  });

  it("clearKo removes only that team's KO ghosts, not projectile fades or the other team", () => {
    const { r, pool } = setup();
    const src = new FakeImage();
    const base = new Float64Array(256);
    pool.knockOut(src as never, 0, base, 0, 'hero', 0);
    pool.knockOut(src as never, 1, base, 1, 'hero', 0);
    pool.fadeProjectile(false, snap(), 0, 1, 'k', 'f');
    pool.clearKo(0);
    expect(pool.live).toBe(2);
    expect((r.images[0] as FakeImage).visible).toBe(false);
    expect((r.images[1] as FakeImage).visible).toBe(true);
    expect((r.images[2] as FakeImage).visible).toBe(true);
  });

  it('a sheet KO row replaces the procedural fall (no rotation) and destroy frees every image', () => {
    const r = rig();
    const clk = new PoseClock();
    const book = { has: () => true, frame: () => ({ texture: 'plain', frame: 'ko-1', flipX: true }), texture: (s: string, p: string) => `${s}:${p}` } as unknown as SheetBook;
    const pool = new GhostPool(r.scene, clk, book);
    pool.knockOut(new FakeImage() as never, 0, new Float64Array(256), 0, 'hero', 0);
    clk.animMs = 350;
    pool.fade();
    const g = r.images[0] as FakeImage;
    expect(g.texture.key).toBe('hero:plain');
    expect(g.frame.name).toBe('ko-1');
    expect(g.angle).toBe(0);
    pool.destroy();
    expect(g.destroyed).toBe(true);
  });

  it('a shot fading in the image a mirrored KO fall used is not drawn mirrored', () => {
    const { r, clk, pool } = setup();
    const fallen = new FakeImage();
    fallen.flipX = true;
    pool.knockOut(fallen as never, 0, new Float64Array(256), 0, 'hero', 0);
    clk.animMs = 700;
    pool.fade();
    pool.fadeProjectile(false, snap(), 0, 1, 'k', 'f');
    pool.fade();
    expect(r.images.length).toBe(1);
    expect((r.images[0] as FakeImage).flipX).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { CAMERA_ZOOM_MIN, FLOOR_OVERHANG_H } from './arena-camera';
import { mountEarthLight } from './earth-light';
import { mountAmbient } from './terrain-ambient';
import { mountCloudShadows } from './terrain-clouds';
import { mountTileFloor } from './terrain-floor';
import { WALL_Y } from './terrain-stage-layout';
import { BGS, fakeScene, PAINT, TILES } from './terrain-view-testkit';
import { drawBackdrops, mountLayers } from './terrain-view-frame';
import { mountVoidFloor } from './void-floor';

/** The lowest world y the camera shows: it stays centred on 360, so fully zoomed out this is 900. */
const LOWEST = 360 + 360 / CAMERA_ZOOM_MIN;
/** Room the floor keeps under that for the camera shake. */
const SHAKE = 10;
/** One stage's painted floor in the atlas: from the wall to the bottom of the arena. */
const PAINT_H = 720 - WALL_Y;

/** A game object that takes any call and returns itself; `on` overrides the calls worth watching. */
function chain(on: Record<string, (...a: number[]) => unknown> = {}): unknown {
  const p: unknown = new Proxy({}, { get: (_t, k: string) => (...a: number[]) => { on[k]?.(...a); return p; } });
  return p;
}

const mount = () => {
  const arena = fakeScene([TILES, PAINT]);
  const floor = mountTileFloor(arena.scene, '/', 7, 5);
  const paints = () => arena.made.filter((o) => o.kind === 'image' && o.texture.key === PAINT);
  const rects = () => arena.made.filter((o) => o.kind === 'rectangle');
  return { arena, floor, paints, rects };
};

describe('floor under the zoomed-out camera', () => {
  it('draws a mirrored copy of the stage floor from the seam down past the lowest view', () => {
    const { arena, floor, paints } = mount();
    for (const stage of [1, 2, 3, 4]) {
      floor.update(stage, 1);
      const copy = paints().find((o) => o.flipY);
      expect(copy?.visible).toBe(true);
      const frame = arena.frames.get(`${PAINT}/${copy?.frame ?? ''}`);
      // No gap under the painted floor, and it reaches the bottom of the lowest view.
      expect(copy?.y).toBeLessThanOrEqual(720);
      expect((copy?.y ?? 0) + (frame?.h ?? 0)).toBeGreaterThanOrEqual(LOWEST + SHAKE);
      // Flipped, the frame's last row meets the seam: the bottom of this stage's floor, never the next stage's top.
      const end = (frame?.y ?? 0) + (frame?.h ?? 0);
      expect(end).toBeGreaterThanOrEqual(stage * PAINT_H - 2);
      expect(end).toBeLessThan(stage * PAINT_H);
      expect(frame?.y).toBeGreaterThanOrEqual((stage - 1) * PAINT_H);
    }
    expect(paints()).toHaveLength(2); // one image and one copy, whatever the stage
    floor.update(0, 1);
    expect(paints().every((o) => !o.visible)).toBe(true);
  });

  it('keeps the veil over the copy and the flat fill behind it, hidden while the floor fades', () => {
    const { floor, paints, rects } = mount();
    floor.update(1, 1);
    const veil = rects().find((o) => o.y === WALL_Y);
    const fill = rects().find((o) => o.y === 720);
    const copy = paints().find((o) => o.flipY);
    expect(WALL_Y + (veil?.height ?? 0)).toBeGreaterThanOrEqual(LOWEST);
    expect(fill?.visible).toBe(true);
    expect(fill?.depth).toBeLessThan(copy?.depth ?? 0);
    floor.update(1, 0.5);
    expect(fill?.visible).toBe(false);
    expect(copy?.alpha).toBe(0.5);
  });

  it('carries the earth wash and the air wash down with it', () => {
    const earth = fakeScene();
    mountEarthLight(earth.scene).update(3, 1, 0, false, false);
    const wash = earth.made.find((o) => o.texture.key === 'earth-light:wash');
    expect(WALL_Y + (wash?.height ?? 0)).toBeGreaterThanOrEqual(LOWEST);

    const air = fakeScene();
    mountLayers(air.scene, '/', 7).shade.update(4, 1, true, [], 0);
    const indigo = air.made.find((o) => o.kind === 'rectangle');
    expect(indigo?.height).toBe(720 + FLOOR_OVERHANG_H);
    expect(indigo?.height).toBeGreaterThanOrEqual(LOWEST);
  });

  it.each([
    ['the light lift', (scene: never) => { mountAmbient(scene, { textures: { exists: () => true, get: () => ({ getContext: () => null }) }, cameras: { main: {} }, scale: { on: () => undefined }, add: { image: () => chain() } } as never, 5).update(1, 0, true, 1); }],
    ['the air sky wash', (scene: never) => { mountCloudShadows(scene).update(4, 0, true, 1); }],
  ])('carries %s down with it, so no step shows at the seam', (_name, draw) => {
    const bottoms: number[] = [];
    const g = chain({ fillRect: (_x: number, y: number, _w: number, h: number) => bottoms.push(y + h) });
    draw({ add: { graphics: () => g } } as never);
    expect(Math.max(...bottoms)).toBeGreaterThanOrEqual(LOWEST + SHAKE);
  });
});

describe('floor under the zoomed-out camera, in motion', () => {
  it('stops the painted floor where its mirrored copy starts, so a fading floor draws no row twice', () => {
    const { arena, floor, paints } = mount();
    floor.update(1, 0.5);
    const paint = paints().find((o) => !o.flipY);
    const copy = paints().find((o) => o.flipY);
    const frame = arena.frames.get(`${PAINT}/${paint?.frame || 'floor1'}`);
    expect((paint?.y ?? 0) + (frame?.h ?? 0)).toBe(copy?.y);
  });

  it('puts a flipped copy of both backdrops under the arena during a stage swap', () => {
    const arena = fakeScene(BGS);
    const p = { bg: undefined, next: undefined, bgBelow: undefined, nextBelow: undefined } as unknown as Parameters<typeof drawBackdrops>[1];
    const drawn = { backdrop: '', nextBackdrop: 0 };
    drawBackdrops(arena.scene, p, { swapLeft: 5, swapTo: 2 } as never, 1, false, false, drawn);
    const copies = arena.made.filter((o) => o.flipY);
    expect(copies.map((o) => [o.texture.key, o.y, o.visible])).toEqual([['bg:fire', 720, true], ['bg:water', 720, true]]);
    expect(copies[1]?.alpha).toBe(drawn.nextBackdrop);
    expect(copies[0]?.depth).toBeLessThan(copies[1]?.depth ?? 0);
    drawBackdrops(arena.scene, p, { swapLeft: 0, swapTo: 0 } as never, 2, false, false, drawn);
    expect(copies.map((o) => [o.texture.key, o.visible])).toEqual([['bg:water', true], ['bg:water', false]]);
    expect(arena.made.filter((o) => o.flipY)).toHaveLength(2);
  });

  it('carries the Void floor down past the lowest view', () => {
    const bottoms: number[] = [];
    const g = chain({ fillRect: (_x: number, y: number, _w: number, h: number) => bottoms.push(y + h) });
    mountVoidFloor({ add: { graphics: () => g } } as never, 1920, 720, 0).update(true, 1, 0, true);
    expect(Math.max(...bottoms)).toBeGreaterThanOrEqual(LOWEST + SHAKE);
  });
});

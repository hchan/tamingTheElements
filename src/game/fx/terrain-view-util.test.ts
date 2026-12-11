import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { HUD_AVOID_KEY, type HudRect } from '../hud/arcade-hud';
import { ARENA_W } from './terrain-view-consts';
import { cameraSpan, publishAvoid } from './terrain-view-util';

const asScene = (stub: object): Phaser.Scene => stub as unknown as Phaser.Scene;
const asRect = (stub: object): HudRect => stub as unknown as HudRect;
const sceneWith = (cam: object | undefined): Phaser.Scene => asScene({ cameras: { main: cam } });
const hudWith = (store: Map<string, unknown>): Phaser.Scene =>
  asScene({ registry: { get: (k: string) => store.get(k), set: (k: string, v: unknown) => { store.set(k, v); } } });

describe('cameraSpan', () => {
  it('covers the whole arena when the camera reports no zoom', () => {
    const out = { x: -1, w: -1 };
    cameraSpan(sceneWith({}), out);
    expect(out).toEqual({ x: 0, w: ARENA_W });
    cameraSpan(sceneWith(undefined), out);
    expect(out).toEqual({ x: 0, w: ARENA_W });
  });

  it('shrinks the span by the zoom, centred on the camera middle', () => {
    const out = { x: 0, w: 0 };
    cameraSpan(sceneWith({ zoom: 2, width: 800, scrollX: 1000 }), out);
    expect(out).toEqual({ x: 1200, w: 400 });
  });

  it('clamps to the arena edges', () => {
    const out = { x: 0, w: 0 };
    cameraSpan(sceneWith({ zoom: 1, width: 800, scrollX: -100 }), out);
    expect(out.x).toBe(0);
    expect(out.w).toBe(700);
    cameraSpan(sceneWith({ zoom: 1, width: 800, scrollX: ARENA_W - 300 }), out);
    expect(out.x + out.w).toBe(ARENA_W);
    expect(out.x).toBe(ARENA_W - 300);
  });

  it('treats zero zoom as no camera info', () => {
    const out = { x: 5, w: 5 };
    cameraSpan(sceneWith({ zoom: 0, width: 800, scrollX: 10 }), out);
    expect(out).toEqual({ x: 0, w: ARENA_W });
  });
});

describe('publishAvoid', () => {
  const box = asRect({ x: 1, y: 2, w: 3, h: 4 });

  it('creates the registry list and puts the box in slot 0', () => {
    const store = new Map<string, unknown>();
    publishAvoid(hudWith(store), box);
    expect(store.get(HUD_AVOID_KEY)).toEqual([[box]]);
  });

  it('replaces the previous box in place and keeps other slots', () => {
    const other = [asRect({ x: 9 })];
    const slot0: HudRect[] = [box];
    const all = [slot0, other];
    const store = new Map<string, unknown>([[HUD_AVOID_KEY, all]]);
    const next = asRect({ x: 7, y: 7, w: 1, h: 1 });
    publishAvoid(hudWith(store), next);
    expect(store.get(HUD_AVOID_KEY)).toBe(all);
    expect(all[0]).toBe(slot0);
    expect(slot0).toEqual([next]);
    expect(all[1]).toBe(other);
  });

  it('empties slot 0 when the box is undefined', () => {
    const store = new Map<string, unknown>();
    publishAvoid(hudWith(store), box);
    publishAvoid(hudWith(store), undefined);
    expect(store.get(HUD_AVOID_KEY)).toEqual([[]]);
  });
});

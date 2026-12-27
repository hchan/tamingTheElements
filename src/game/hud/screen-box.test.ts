import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../boot/viewport';
import { mountShakeScroll } from '../fx/camera-shake';
import { screenBox } from './screen-box';

type Cam = { zoom: number; scrollX: number; scrollY: number; width: number; height: number };
const scene = (cam: Cam, width: number, height = (width * LOGICAL_HEIGHT) / LOGICAL_WIDTH): Phaser.Scene =>
  ({ cameras: { main: cam }, scale: { width, height } }) as unknown as Phaser.Scene;

describe('screenBox', () => {
  it('is the identity at the logical size with the default camera', () => {
    expect(screenBox(scene({ zoom: 1, scrollX: 0, scrollY: 0, width: 1280, height: 720 }, LOGICAL_WIDTH))).toEqual({ x: 0, y: 0, scale: 1 });
  });

  it('scales with the canvas width', () => {
    expect(screenBox(scene({ zoom: 1, scrollX: 0, scrollY: 0, width: 640, height: 360 }, LOGICAL_WIDTH / 2)).scale).toBe(0.5);
  });

  it('follows the camera scroll when unzoomed', () => {
    expect(screenBox(scene({ zoom: 1, scrollX: 300, scrollY: 40, width: 1280, height: 720 }, LOGICAL_WIDTH))).toEqual({ x: 300, y: 40, scale: 1 });
  });

  it('zoomed in 2x the view covers half the world around the same centre, at half scale', () => {
    const b = screenBox(scene({ zoom: 2, scrollX: 100, scrollY: 50, width: 1280, height: 720 }, LOGICAL_WIDTH));
    expect(b.scale).toBe(0.5);
    expect(b.x).toBe(100 + 1280 / 4);
    expect(b.y).toBe(50 + 720 / 4);
  });

  it('zoomed out 2x the view covers twice the world, so the box starts before the scroll and is double scale', () => {
    const b = screenBox(scene({ zoom: 0.5, scrollX: -200, scrollY: -100, width: 1280, height: 720 }, LOGICAL_WIDTH));
    expect(b.scale).toBe(2);
    expect(b.x).toBe(-200 - 640);
    expect(b.y).toBe(-100 - 360);
  });

  it('with the wide view the 1280 box sits in the middle of the wider canvas', () => {
    // 1642 logical px wide at resolution 2: the camera is 3284 x 1440 device px, centred on (640, 360) at zoom 2.
    const b = screenBox(scene({ zoom: 2, scrollX: 640 - 3284 / 2, scrollY: 360 - 1440 / 2, width: 3284, height: 1440 }, 3284, 1440));
    expect(b).toEqual({ x: 0, y: 0, scale: 1 });
  });
});

describe('screenBox during a camera shake', () => {
  // camera-shake.ts draws the frame with the scroll taken down by the shake offset. A screen-fixed layer has to move with it, or it
  // shakes with the world and the action bar's first slot is cut off at the left edge.
  it('stays put in the view the renderer then draws', () => {
    const handlers = new Map<string, () => void>();
    const shakeEffect = { isRunning: true, _offsetX: 24, _offsetY: -12, preRender: (): void => undefined };
    const cam = { zoom: 2, scrollX: 100, scrollY: 50, width: 1280, height: 720, shakeEffect };
    const on = (e: string, f: () => void): void => { handlers.set(e, f); };
    const s = scene(cam, LOGICAL_WIDTH);
    Object.assign(s, { events: { on, once: on, off: (): void => undefined }, registry: { get: () => undefined, set: () => undefined } });
    mountShakeScroll(s);
    const box = screenBox(s); // the Arena's update
    handlers.get('prerender')?.(); // the render
    const left = cam.scrollX + cam.width / 2 - cam.width / 2 / cam.zoom;
    const top = cam.scrollY + cam.height / 2 - cam.height / 2 / cam.zoom;
    expect((box.x - left) * cam.zoom).toBe(0);
    expect((box.y - top) * cam.zoom).toBe(0);
  });
});

describe('screenBox on a tall view', () => {
  it('anchors the 1280x720 box to the bottom edge', () => {
    // 1280x1944 game at res 1: the camera shows 1944 world px; the box's top is 720 above the bottom.
    const b = screenBox(scene({ zoom: 1, scrollX: 0, scrollY: 0, width: 1280, height: 1944 }, LOGICAL_WIDTH, 1944));
    expect(b).toEqual({ x: 0, y: 1944 - 720, scale: 1 });
  });
  it('is the same as the centred box at a 720 view', () => {
    const a = screenBox(scene({ zoom: 1.5, scrollX: 90, scrollY: 30, width: 1920, height: 1080 }, 1920, 1080));
    expect(a.y).toBeCloseTo(30 + 540 - 360, 9);
  });
});

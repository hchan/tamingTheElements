import type Phaser from 'phaser';
import { registerFxProbe } from './fx-probe';

type ShakeEffect = { isRunning: boolean; _offsetX: number; _offsetY: number; preRender: () => void };

/** World width per panning camera: its shake never shows past the side walls. */
const walls = new WeakMap<Phaser.Cameras.Scene2D.Camera, number>();

export function limitShake(cam: Phaser.Cameras.Scene2D.Camera, worldWidth: number): void {
  walls.set(cam, worldWidth);
}

/**
 * World px by which this frame's render will move the camera scroll back ({0, 0} when no shake runs). The effect has already
 * stepped when the scene's `update` runs, so a screen-fixed layer subtracts this to stand still while the world shakes.
 */
export function shakeOffset(cam: Phaser.Cameras.Scene2D.Camera): { x: number; y: number } {
  const fx = cam.shakeEffect as unknown as ShakeEffect | undefined;
  if (!fx?.isRunning) return { x: 0, y: 0 };
  const x = Math.round(fx._offsetX / cam.zoom);
  const y = Math.round(fx._offsetY / cam.zoom);
  const world = walls.get(cam);
  if (world === undefined) return { x, y };
  // The window is [left, left + span] and the offset moves it left by x, so x may not take it past either wall.
  const span = cam.width / cam.zoom;
  const left = cam.scrollX + (cam.width - span) / 2;
  return { x: Math.max(Math.min(0, left + span - world), Math.min(Math.max(0, left), x)), y };
}

/**
 * Camera shake without Phaser's matrix offset. `Camera.shake` translates the camera matrix after the view is built, and in
 * Phaser 4.2 a character drawn while that offset is live comes out clipped to jagged rectangles and wedges (QA r16: Pax's
 * hurt frame on the water stage). The effect still runs (timing, progress, `isRunning`, our decay), but its matrix hook is
 * a no-op and the same offset is applied to the camera scroll for the render only, then taken back.
 */
export function mountShakeScroll(scene: Phaser.Scene): void {
  const cam = scene.cameras.main;
  const fx = cam.shakeEffect as unknown as ShakeEffect;
  fx.preRender = (): void => undefined;
  let dx = 0;
  let dy = 0;
  /** The offset of the latest render (the `hitFx` test probe's read-out; 0 when no shake ran). */
  let appliedX = 0;
  let appliedY = 0;
  registerFxProbe(scene, 'shake', () => ({ x: appliedX, y: appliedY }));
  const before = (): void => {
    ({ x: dx, y: dy } = shakeOffset(cam));
    appliedX = dx;
    appliedY = dy;
    cam.scrollX -= dx;
    cam.scrollY -= dy;
  };
  const after = (): void => {
    cam.scrollX += dx;
    cam.scrollY += dy;
    dx = 0;
    dy = 0;
  };
  scene.events.on('prerender', before);
  // 'render' is the scene's after-drawing event. 'postrender' is only a game event: on a scene it never fires, and the offset stayed in the scroll.
  scene.events.on('render', after);
  // game.destroy emits 'destroy' on a running scene without 'shutdown', so both events clean up (idempotent).
  const off = (): void => {
    scene.events.off('prerender', before).off('render', after).off('shutdown', off).off('destroy', off);
  };
  scene.events.once('shutdown', off);
  scene.events.once('destroy', off);
}

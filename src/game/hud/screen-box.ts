import type Phaser from 'phaser';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, resolutionOf, viewHeight, viewWidth } from '../boot/viewport';
import { shakeOffset } from '../fx/camera-shake';

/**
 * The central 1280x720 screen box in world px right now, read from the live main camera (Arcade pan, zoom and any cinematic
 * zoom), so screen-space layers in the Arena scene (action bar, swap notice) stay fixed on screen: logical (sx, sy) goes to
 * `x + sx * scale, y + sy * scale`. A running camera shake is taken off, so the layer does not move with it. With the wide view the canvas is wider than the box and the box sits in its middle; a tall view (portrait play) keeps it at the bottom.
 * Classic never calls this (its camera is the fixed fit camera).
 */
export function screenBox(scene: Phaser.Scene): { x: number; y: number; scale: number } {
  const cam = scene.cameras.main;
  const world = 1 / cam.zoom;
  const res = resolutionOf(scene);
  // The 1280x720 box sits at the BOTTOM of a tall view (portrait play): its top is 720 logical px above the view's bottom edge. Same as centring at 720.
  const half = (viewHeight(scene) * res * world) / 2;
  const shake = shakeOffset(cam);
  return {
    x: cam.scrollX - shake.x + cam.width / 2 - (LOGICAL_WIDTH * res * world) / 2,
    y: cam.scrollY - shake.y + cam.height / 2 + half - LOGICAL_HEIGHT * res * world,
    scale: res * world,
  };
}

/** Every visible text of `scene` as a box in that 1280x720 box's logical px (the units of `ActionBarView.screenSlots`), for test probes. */
export function screenTexts(scene: Phaser.Scene): { text: string; x: number; y: number; w: number; h: number }[] {
  const cam = scene.cameras.main;
  const k = cam.zoom / resolutionOf(scene);
  const shake = shakeOffset(cam);
  const left = cam.scrollX - shake.x + cam.width / 2 - cam.width / 2 / cam.zoom;
  const top = cam.scrollY - shake.y + cam.height / 2 - cam.height / 2 / cam.zoom;
  return scene.children.list
    .filter((o): o is Phaser.GameObjects.Text => o.type === 'Text' && (o as Phaser.GameObjects.Text).visible)
    .map((o) => {
      const b = o.getBounds();
      return { text: o.text, x: (b.x - left) * k - (viewWidth(scene) - LOGICAL_WIDTH) / 2, y: (b.y - top) * k - (viewHeight(scene) - LOGICAL_HEIGHT), w: b.width * k, h: b.height * k };
    });
}

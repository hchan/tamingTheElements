import type Phaser from 'phaser';
import { HUD_AVOID_KEY, type HudRect } from '../hud/arcade-hud';
import { ARENA_W } from './terrain-view-consts';

/** Camera span and HUD avoid-rect helpers of the terrain view (moved out of terrain-view.ts, no change). */

/** Writes the camera's view in world px (x and w) into `out`, kept inside the arena; the whole arena when the camera reports no zoom (unit fakes). */
export function cameraSpan(arena: Phaser.Scene, out: { x: number; w: number }): void {
  const cam = arena.cameras.main as Partial<Phaser.Cameras.Scene2D.Camera> | undefined;
  const zoom = cam?.zoom ?? Number.NaN;
  const width = cam?.width ?? Number.NaN;
  const scroll = cam?.scrollX ?? Number.NaN;
  let l = 0;
  let r = ARENA_W;
  if (Number.isFinite(zoom) && zoom > 0 && Number.isFinite(width) && Number.isFinite(scroll)) {
    const w = width / zoom;
    l = Math.max(0, scroll + width / 2 - w / 2);
    r = Math.min(ARENA_W, scroll + width / 2 + w / 2);
  }
  out.x = l;
  out.w = r - l;
}

/** Slot 0 of HUD_AVOID_KEY: the badge's plate for the anchored combo counter to stay clear of; empty when `box` is undefined. */
export function publishAvoid(hud: Phaser.Scene, box: HudRect | undefined): void {
  const reg = hud.registry;
  let all = reg.get(HUD_AVOID_KEY) as HudRect[][] | undefined;
  if (!all) reg.set(HUD_AVOID_KEY, (all = []));
  const slot: HudRect[] = all[0] ?? (all[0] = []);
  slot.length = 0;
  if (box) slot.push(box);
}

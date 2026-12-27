import type Phaser from 'phaser';
import { COMBO_RECTS_KEY, HUD_AVOID_KEY, hudFrame, viewOfCamera, type HudRect } from '../hud/arcade-hud';
import { viewHeight, viewWidth } from '../boot/viewport';
import { projectToHud } from '../hud/damage-number-math';
import { ARENA_W } from './terrain-view-consts';
import { GEM_SPOTS_KEY, gemMeets } from './gem-boxes';

/** Camera span, HUD avoid-rect, combo-tally cover and drawn-gem helpers of the terrain view. */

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

/** Scratch for tallyOver (no allocation per frame). */
const camView = { x: 0, y: 0, w: 0, h: 0 };
const hudView = { x: 0, y: 0, w: 0, h: 0 };
const topLeft = { x: 0, y: 0 };
const bottomRight = { x: 0, y: 0 };

/**
 * True while the combo tally (its published HUD boxes) lies over the world box of chip `i` (`box`: x, y, w, h per chip),
 * so the chip's words can step aside. The box is projected through the Arena camera into HUD px.
 */
export function tallyOver(arena: Phaser.Scene, hud: Phaser.Scene, box: Float64Array, i: number): boolean {
  const tally = hud.registry.get(COMBO_RECTS_KEY) as readonly HudRect[] | undefined;
  if (!tally?.length || i < 0) return false;
  viewOfCamera(arena.cameras.main, camView);
  hudFrame(viewWidth(arena), hudView, viewHeight(arena));
  const x = box[i * 4] ?? 0;
  const y = box[i * 4 + 1] ?? 0;
  projectToHud(x, y, camView, hudView, topLeft);
  projectToHud(x + (box[i * 4 + 2] ?? 0), y + (box[i * 4 + 3] ?? 0), camView, hudView, bottomRight);
  return tally.some((r) => r.x < bottomRight.x && topLeft.x < r.x + r.w && r.y < bottomRight.y && topLeft.y < r.y + r.h);
}

/** True when the world rect (a floor chip's plate) meets an element gem drawn in `arena`, which draws above the chips. */
export function onGem(arena: Phaser.Scene, l: number, t: number, w: number, h: number): boolean {
  if ((globalThis as { tteTmpBefore?: boolean }).tteTmpBefore === true) return false;
  return gemMeets(arena.registry.get(GEM_SPOTS_KEY) as readonly { x: number; y: number }[] | undefined, l, t, w, h);
}

/** True while the combo tally or an element gem lies over chip `i` (`box` as in `tallyOver`), so its words step aside. */
export function chipCovered(arena: Phaser.Scene, hud: Phaser.Scene, box: Float64Array, i: number): boolean {
  if (i < 0) return false;
  return tallyOver(arena, hud, box, i) || onGem(arena, box[i * 4] ?? 0, box[i * 4 + 1] ?? 0, box[i * 4 + 2] ?? 0, box[i * 4 + 3] ?? 0);
}

import type Phaser from 'phaser';

/** Pale ice blue of the rim, a touch lighter than the frost tint. */
export const FROST_RIM_COLOR = 0xcdeeff;
/** Inner glow strength; the outer glow stays 0 so the shape reads solid, not haloed. */
export const FROST_RIM_INNER = 1.2;

/** Phaser renderer type for WebGL (`Phaser.WEBGL`). */
const WEBGL = 2;

interface GlowLike {
  active: boolean;
  setActive?: (on: boolean) => unknown;
}
interface FilterImage {
  enableFilters?: () => unknown;
  filters?: { internal?: { addGlow?: (color: number, outer: number, inner: number, scale: number) => GlowLike } };
}

/** The glow of each image, created on the first freeze and only toggled afterwards. */
const glows = new WeakMap<object, GlowLike>();

/** True for the statuses that show the frozen edge. */
export function frostRimOn(kind: string | undefined): boolean {
  return kind === 'iced' || kind === 'locked';
}

/**
 * Faint icy internal glow on a frozen hero image: on while `on`, inactive (no filter pass) at rest. WebGL only; on any other
 * renderer, or when the filter list is missing or throws, it does nothing.
 */
export function setFrostRim(scene: Phaser.Scene, img: Phaser.GameObjects.Image, on: boolean): void {
  let glow = glows.get(img);
  if (!glow) {
    if (!on || (scene as { game?: { renderer?: { type?: number } } }).game?.renderer?.type !== WEBGL) return;
    try {
      const o = img as unknown as FilterImage;
      if (typeof o.enableFilters !== 'function') return;
      o.enableFilters();
      glow = o.filters?.internal?.addGlow?.(FROST_RIM_COLOR, 0, FROST_RIM_INNER, 1);
    } catch (err) {
      console.debug('frost rim unavailable', err);
      return;
    }
    if (!glow) return;
    glows.set(img, glow);
  }
  if (glow.active !== on) {
    if (glow.setActive) glow.setActive(on);
    else glow.active = on;
  }
}

/** Where the element gems are drawn, shared by the gem view (which draws them) and the floor chips (which keep clear). */

/** Readable radius, larger than half the sim's 40 px pickup box (data/gems.ts GEM_BOX_PX, not exported from the core index). */
export const GEM_RADIUS = 32;
/** Arena registry key: the world-px centres of the gems drawn on the last frame. */
export const GEM_SPOTS_KEY = 'tte.gemSpots';
/** Room for the stroke around a gem's outline. */
const GEM_CLEAR = 4;

/** True when the world rect (left, top, w, h) meets any drawn gem. */
export function gemMeets(spots: readonly { readonly x: number; readonly y: number }[] | undefined, l: number, t: number, w: number, h: number): boolean {
  const r = GEM_RADIUS + GEM_CLEAR;
  return spots?.some((s) => l < s.x + r && l + w > s.x - r && t < s.y + r && t + h > s.y - r) === true;
}

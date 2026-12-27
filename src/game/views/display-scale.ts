import { arcadeHeroScale } from './hero-scale';

/**
 * Per-sprite extra display scale (view only; sim boxes never change). Some baked sheets draw the body smaller inside the
 * frame box than their neighbours, so the hero reads small on screen. The factor multiplies the hero scale, so the visual
 * box, glow, halo, shadow and attachments grow together about the feet centre. Sprites not listed draw at 1.
 */
export const DISPLAY_SCALE: Readonly<Record<string, number>> = { zephra: 1.15, wispera: 1.5, ouroth: 0.55 };
// ouroth 0.55: its sim box is already 200 px wide, so the 2x hero scale drew a 400 px coil (QA 2026-12-20, ouroth-drawn-too-big-1220).

/** The extra display scale for sprite `name` (1 when unlisted). */
export function displayScaleOf(name: string): number {
  return Object.hasOwn(DISPLAY_SCALE, name) ? (DISPLAY_SCALE[name] ?? 1) : 1;
}

/**
 * The scale hero `name` (sim box height `h`) is drawn at over its sim box in Arcade: the presentation scale times its display
 * scale. Every view that draws or hugs the drawn body reads this, never `arcadeHeroScale` alone.
 */
export function arcadeBodyScale(name: string, h: number): number {
  return arcadeHeroScale(h) * displayScaleOf(name);
}

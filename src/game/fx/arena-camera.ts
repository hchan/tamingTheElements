/**
 * Pan/zoom framing for the wide Arcade arena (view only; WP 38a). Pure: no Phaser, no sim state, never feeds
 * back into the sim. Floats and Math.exp are fine here (the src/core determinism rules do not apply to view code).
 */

/** Keep each fighter at least this far (world px) inside the visible edge. */
export const CAMERA_MARGIN = 160;
/** Widest view allowed: 1920 px (the whole Arcade world), so both fighters are always on screen (SF2/MvC: nobody leaves the picture). */
export const CAMERA_ZOOM_MIN = 1280 / 1920;
/**
 * World px of floor drawn below the arena's bottom edge (y 720): the camera stays centred on y 360, so zoomed out it sees down
 * to 360 + 360 / CAMERA_ZOOM_MIN (900). The rest is room for the shake.
 */
export const FLOOR_OVERHANG_H = 200;
/** Ease rate per second: 1 - exp(-rate * dt) equals about 0.15 per frame at 60 fps. */
const CAMERA_EASE_RATE = 12;

export interface CameraFraming {
  /** World x the camera looks at. */
  readonly centerX: number;
  /** 1 = exactly viewWidth world px visible; below 1 shows more. */
  readonly zoom: number;
}

export interface CameraInput {
  /** Centre x of the two live fighters (active fighter of each team in tag). */
  readonly x1: number;
  readonly x2: number;
  readonly worldWidth: number;
  /** Larger half-width (world px) of the two fighters' boxes; a giant (up to 4x = 160) keeps its whole body inside the margin. Default 40 (a 1x hero). */
  readonly reach?: number;
  /** Logical viewport width at zoom 1 (1280). */
  readonly viewWidth: number;
  /** Reduced motion: no smoothing, the pan snaps; zoom stays 1 while both bodies fit, else it cuts to the widest view. */
  readonly reducedMotion?: boolean;
  /** Highest zoom (default 1: never closer than viewWidth world px). Portrait play's tall view allows more, since it has spare height. */
  readonly zoomMax?: number;
  /** Keep each fighter this far inside the visible edge (default {@link CAMERA_MARGIN}; smaller in portrait, where the view is narrow). */
  readonly margin?: number;
}

/** Keep the view inside [0, worldWidth]; a view wider than the world centres on it. */
export function clampCenter(centerX: number, zoom: number, worldWidth: number, viewWidth: number): number {
  const half = viewWidth / zoom / 2;
  if (half * 2 >= worldWidth) return worldWidth / 2;
  return Math.min(worldWidth - half, Math.max(half, centerX));
}

/** The widest framing: never past the world itself (a 1280 world stays at zoom 1, the same picture as the fixed camera). */
export function zoomFloor(worldWidth: number, viewWidth: number): number {
  return Math.min(1, Math.max(CAMERA_ZOOM_MIN, viewWidth / worldWidth));
}

/** The framing the camera wants this instant (no smoothing). */
export function idealFraming(i: CameraInput): CameraFraming {
  const floor = zoomFloor(i.worldWidth, i.viewWidth);
  const top = Math.max(1, i.zoomMax ?? 1);
  const reach = i.reach ?? 40;
  const apart = Math.abs(i.x1 - i.x2);
  const fitted = Math.min(top, Math.max(floor, i.viewWidth / (apart + 2 * ((i.margin ?? CAMERA_MARGIN) + Math.max(0, reach - 40)))));
  // Reduced motion keeps zoom 1 until a body would leave the picture: nobody may be off screen.
  const zoom = i.reducedMotion ? (apart + 2 * reach <= i.viewWidth ? 1 : floor) : fitted;
  return { centerX: clampCenter((i.x1 + i.x2) / 2, zoom, i.worldWidth, i.viewWidth), zoom };
}

/** After a reduced-motion cut to the widest view, stay there until both fit inside the margin again (no flicker at the edge). */
function reducedFraming(i: CameraInput, ideal: CameraFraming, prev: CameraFraming): CameraFraming {
  if (prev.zoom >= 1 || ideal.zoom < 1 || idealFraming({ ...i, reducedMotion: false }).zoom >= 1) return ideal;
  const zoom = zoomFloor(i.worldWidth, i.viewWidth);
  return { centerX: clampCenter((i.x1 + i.x2) / 2, zoom, i.worldWidth, i.viewWidth), zoom };
}

/**
 * Next framing. `prev` undefined or `snap` (round reset) returns the ideal framing directly, and reduced motion never eases;
 * otherwise centre and zoom ease exponentially (frame-rate independent in `dtSeconds`). The eased centre is
 * re-clamped at the eased zoom so a wall is never left uncovered mid-ease.
 */
export function cameraTarget(i: CameraInput, prev: CameraFraming | undefined, dtSeconds: number, snap = false): CameraFraming {
  const ideal = idealFraming(i);
  if (!prev || snap) return ideal;
  if (i.reducedMotion) return reducedFraming(i, ideal, prev);
  const a = 1 - Math.exp(-CAMERA_EASE_RATE * Math.max(0, dtSeconds));
  const zoom = prev.zoom + (ideal.zoom - prev.zoom) * a;
  const eased = clampCenter(prev.centerX + (ideal.centerX - prev.centerX) * a, zoom, i.worldWidth, i.viewWidth);
  return { centerX: keepInView(eased, zoom, i), zoom };
}

/** A fighter is never allowed closer than this (world px at the current zoom) to the visible edge, however fast it is launched. */
export const CAMERA_EDGE_GUARD = 48;

/**
 * Catch-up for a combo start: a hit launches the victim faster than the ease follows, so the eased centre is shifted just far enough
 * to keep both fighters at least {@link CAMERA_EDGE_GUARD} inside the view (then re-clamped to the walls). If both cannot fit it
 * leaves the centre alone. Reduces how often the anchored combo counter needs its wall clamp.
 */
export function keepInView(centerX: number, zoom: number, i: CameraInput): number {
  const half = i.viewWidth / zoom / 2;
  const lo = Math.min(i.x1, i.x2) - CAMERA_EDGE_GUARD;
  const hi = Math.max(i.x1, i.x2) + CAMERA_EDGE_GUARD;
  if (hi - lo > half * 2) return centerX;
  let c = centerX;
  if (lo < c - half) c = lo + half;
  else if (hi > c + half) c = hi - half;
  return clampCenter(c, zoom, i.worldWidth, i.viewWidth);
}

/**
 * The world x the K.O. punch-in zooms about, moved just enough that everyone still standing (drawn extent `[lo, hi]`) stays
 * in the picture. `centerX` is the framing it zooms over, `z` the punch zoom, `half` half the zoomed window (world px).
 */
export function punchKeeping(px: number, centerX: number, z: number, half: number, lo: number, hi: number): number {
  if (!(z > 1) || !(hi - lo <= half * 2)) return px;
  const wanted = px - (px - centerX) / z;
  const kept = Math.min(lo + half, Math.max(hi - half, wanted));
  return kept === wanted ? px : (kept - centerX / z) / (1 - 1 / z);
}

/**
 * The screen x to zoom about so a caster's drawn box `[lo, hi]` (screen px) stays inside `[mLo, span - mHi]` after zooming by
 * `z` (WP-HC1). Zooming about A maps x to A + (x - A) z, so the box fits while (hi z - span + mHi)/(z - 1) <= A <= (lo z - mLo)/(z - 1).
 * The box centre is clamped into that range, then into [0, span]; an empty range (a box wider than the screen) or no zoom
 * falls back to the centre.
 */
export function punchAnchor(lo: number, hi: number, z: number, span: number, mLo: number, mHi: number): number {
  const centre = (lo + hi) / 2;
  if (!(z > 1)) return centre;
  const min = (hi * z - span + mHi) / (z - 1);
  const max = (lo * z - mLo) / (z - 1);
  if (min > max) return centre;
  return Math.min(span, Math.max(0, Math.min(max, Math.max(min, centre))));
}

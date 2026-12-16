import { arcadePlayfield } from '@core/index';
import { TICK_MS } from './terrain-fx';
import { clamp01 } from '../views/pose-math';

/** Depths, sizes, the test-probe types and the floor-word hint fade of the terrain view (moved out of terrain-view.ts, no change). */

/** Length of the tag call in view ticks (hud/tag-fx.ts CALL_TICKS; copied so this lazy chunk does not pull the tag HUD in). */
export const TAG_CALL_TICKS = 60;

/** Over the hero's backdrop (-1), under the weather tint (-0.75), the trails (-0.5) and the fighters (0). */
export const BG_DEPTH = -0.95;
/** The tiled floor: over the backdrops, under the glow and the patches (WP-tile-floor). */
export const TILES_DEPTH = -0.8;
export const GLOW_DEPTH = -0.72;
export const FLOOR_DEPTH = -0.7;
/** Particles and sparks over the fighters (0), under the shields (3). */
export const FX_DEPTH = 2.5;
/** Over the HUD (100-102), like the weather badge. */
export const HUD_DEPTH = 110;
/** The world width: the Arcade playfield (`ARCADE_ARENA_WIDTH`, 1920: 1.5 screens, WP 38d). */
export const ARENA_W = arcadePlayfield().w;
export const ARENA_H = 720;
/** The buff badge sits in the playfield's top-left corner (it starts at y 200), below the HUD block, so it never meets the status chips that wrap under the bar (qa-r114 #5). */
export const BADGE_X = 16;
export const BADGE_Y = 206;
export const BADGE_PX = 26;
export const LABEL_PX = 13;
/** The playfield's vertical span (the HUD ends at 200, the action bar starts near 640): chips are pushed toward its edges, CHIP_GAP clear of their patch. */
export const FIELD_TOP_Y = 222;
export const FIELD_BOTTOM_Y = 628;
export const FIELD_MID_Y = (FIELD_TOP_Y + FIELD_BOTTOM_Y) / 2;
export const CHIP_GAP = 22;
export const ICON = 26;
/** Ambient motes and mist: over the floor, under the fighters' flash effects. */
export const AMBIENT_DEPTH = 0.5;
/**
 * Chip plates and their words sit above the floor patches (-0.7) but under every fighter layer (the lowest, a fighter's ground shadow, is at -0.6; fighters are at 0):
 * a chip can never paint over a character, only fade out of its way. The word is one step above its own plate.
 */
export const CHIP_DEPTH = FLOOR_DEPTH + 0.04;
export const LABEL_DEPTH = CHIP_DEPTH + 0.01;
export const GLOW_RINGS = 4;

export interface TerrainPrefs {
  readonly reduceMotion: boolean;
  readonly highContrast: boolean;
}

/** Read-out for the test probe. */
export interface TerrainState {
  /** The stage drawn (1 fire .. 4 air, 0 none), the patches drawn and their flat rectangles (x, y, w, h each). */
  readonly stage: number;
  readonly patches: number;
  readonly rects: readonly number[];
  /** The word on each patch, the patches' alpha, the glow alpha and the ambient particles and live sparks drawn. */
  readonly labels: readonly string[];
  readonly alpha: number;
  readonly glow: number;
  readonly particles: number;
  readonly sparks: number;
  /** The backdrop's element, the next one's alpha during a swap, and the buff badge text ('' when none). */
  readonly backdrop: string;
  readonly nextBackdrop: number;
  readonly badge: string;
  /** The depth of the chip plates and of their words (both under every fighter layer, which starts at -0.6). */
  readonly chipDepth: number;
  readonly labelDepth: number;
  /** Each chip's plate box in world px and the alpha it is drawn with now (0 when hidden; it eases down while a fighter stands near). */
  readonly chips: readonly { x: number; y: number; w: number; h: number; alpha: number; slot: number }[];
  /** The world rect of the camera's view the chips were kept inside this frame, and the drawn fighters' boxes (padded) they dodge. */
  readonly view: { x: number; y: number; w: number; h: number };
  /** The Phaser noise backdrop (stage-noise): whether the object exists, is shown and its alpha. */
  readonly noise: { readonly made: boolean; readonly visible: boolean; readonly alpha: number };
  readonly floorLight: { readonly made: boolean; readonly visible: boolean; readonly alpha: number; readonly lights: number };
  readonly bodies: readonly { x: number; y: number; w: number; h: number }[];
}

/** Seconds the floor words show the first time a stage appears, and the fade at the end of it. */
const HINT_TICKS = Math.round(4000 / TICK_MS);
const HINT_FADE_TICKS = Math.round(160 / TICK_MS); // CHIP-FADE-1: opaque or gone, a short fade only to avoid a pop
export function labelHintAlpha(sinceFirstSeen: number): number {
  return clamp01((HINT_TICKS - sinceFirstSeen) / HINT_FADE_TICKS);
}

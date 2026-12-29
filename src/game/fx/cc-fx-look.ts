import { TICK_MS } from '@core/menu-index';
import { mute } from './grim-fx';

export { TICK_MS };

export type CcKind = 'reel' | 'stagger' | 'recoil' | 'gust' | 'locked' | 'drag' | 'mired' | 'snared' | 'flung' | 'iced' | 'downed' | 'silenced' | 'dazed';
export type CcKindOrNone = CcKind | 'none';

/** Highest priority first: one pose kind at a time. */
export const CC_PRIORITY: readonly CcKind[] = ['locked', 'iced', 'downed', 'stagger', 'gust', 'dazed', 'reel', 'recoil', 'snared', 'flung', 'mired', 'drag', 'silenced'];
export const BIT: Readonly<Record<CcKind, number>> = { locked: 1, stagger: 2, gust: 4, reel: 8, recoil: 16, snared: 32, flung: 64, mired: 128, drag: 256, iced: 512, downed: 1024, silenced: 2048, dazed: 4096 };

export interface CcLook {
  /** HUD / read-out word, 8 characters or fewer. */
  readonly word: string;
  /** Unit-square polyline (x,y pairs in -1..1): the glyph codes the state without colour. */
  readonly glyph: readonly number[];
  readonly closed: boolean;
  /** Muted 0xRRGGBB. */
  readonly color: number;
  readonly hostile: boolean;
}

export const CC_LOOKS: Readonly<Record<CcKind, CcLook>> = {
  reel: { word: 'STUN', closed: false, color: mute(0xa8a07a), hostile: true, glyph: [-0.9, 0.3, -0.45, -0.5, 0, 0.3, 0.45, -0.5, 0.9, 0.3] },
  stagger: { word: 'STAGGER', closed: true, color: mute(0xb08a6a), hostile: true, glyph: [-0.8, -0.8, 0.1, -0.8, -0.2, 0, 0.8, 0.2, -0.1, 0.9, -0.1, 0.1] },
  recoil: { word: 'RECOIL', closed: false, color: mute(0x9a9a8a), hostile: true, glyph: [0.9, -0.6, -0.5, -0.6, -0.9, 0, -0.5, 0.6, 0.9, 0.6] },
  gust: { word: 'WHIRL', closed: false, color: mute(0x8aa0a8), hostile: true, glyph: [0.8, -0.7, -0.6, -0.7, -0.8, -0.2, 0.6, 0.1, 0.8, 0.5, -0.4, 0.8] },
  locked: { word: 'FROZEN', closed: true, color: mute(0x86a4b0), hostile: true, glyph: [0, -1, 0.7, -0.5, 0.7, 0.5, 0, 1, -0.7, 0.5, -0.7, -0.5] },
  drag: { word: 'DRAG', closed: false, color: mute(0x768a9a), hostile: true, glyph: [-0.9, -0.5, 0.5, -0.5, 0.9, 0, 0.5, 0.5, -0.9, 0.5] },
  mired: { word: 'MIRED', closed: false, color: mute(0x6a6a52), hostile: true, glyph: [-0.9, 0.7, -0.5, 0.1, -0.1, 0.7, 0.3, 0.1, 0.7, 0.7, 0.9, 0.7] },
  snared: { word: 'SNAGGED', closed: false, color: mute(0x9a8660), hostile: true, glyph: [-0.9, 0, -0.3, -0.7, 0.3, 0.7, 0.9, 0, 0.3, -0.7, -0.3, 0.7] },
  iced: { word: 'ICED', closed: true, color: mute(0x9cc0cc), hostile: true, glyph: [0, -1, 0, 1, -0.87, -0.5, 0.87, 0.5, -0.87, 0.5, 0.87, -0.5] },
  downed: { word: 'DOWNED', closed: false, color: mute(0xe0cc9a), hostile: true, glyph: [-0.9, 0.6, -0.2, 0.6, 0.2, 0.2, 0.9, 0.6, 0.9, 0.9, -0.9, 0.9] },
  silenced: { word: 'SILENCED', closed: false, color: mute(0xc8b0e8), hostile: true, glyph: [-0.7, -0.7, 0.7, 0.7, 0, 0, 0.7, -0.7, -0.7, 0.7] },
  dazed: { word: 'DAZED', closed: false, color: mute(0xe6cc78), hostile: true, glyph: [-0.9, 0, -0.45, -0.6, 0, 0, 0.45, -0.6, 0.9, 0, 0.45, 0.6, 0, 0, -0.45, 0.6] },
  flung: { word: 'KNOCK', closed: false, color: mute(0x9a9486), hostile: true, glyph: [-0.9, 0.8, 0.1, -0.1, -0.2, -0.1, 0.9, -0.8] },
};

/** Overlay shape names (pooled image frames or line shapes). Disjoint from IDLE_SHAPES, the ability auras and the status icons. */
export const CC_SHAPES: readonly string[] = ['mote', 'chip', 'gyre', 'muck', 'strand', 'glob', 'scuff', 'puff'];
export const CC_LINE_SHAPES: readonly string[] = ['gyre', 'strand', 'scuff'];
export const CC_FRAMES: readonly string[] = CC_SHAPES.filter((s) => !CC_LINE_SHAPES.includes(s));

/** Kinds that hold the body (locomotion and the idle motif are blended out by `hold`). */
export const CC_HOLDS: Readonly<Record<CcKind, boolean>> = {
  reel: true, stagger: true, recoil: true, gust: true, locked: true, snared: true, flung: false, mired: false, drag: false,
  iced: true, downed: true, dazed: true, silenced: false,
};

export type CcRelease = 'none' | 'shake' | 'snap' | 'settle' | 'unwind' | 'crack' | 'slack' | 'burst' | 'dissolve' | 'lighten' | 'glob' | 'rise';
/** Beat lengths in ms (reduced motion: a fade of at most REDUCED_RELEASE_MS). */
export const RELEASE_MS: Readonly<Record<Exclude<CcRelease, 'none'>, number>> = {
  shake: 140, snap: 60, settle: 100, unwind: 200, crack: 100, slack: 250, burst: 250, dissolve: 150, lighten: 120, glob: 200, rise: 200,
};
export const REDUCED_RELEASE_MS = 120;
export const HOLD_IN_TICKS = 4;
export const SLOW_DRAG_GAIT = 0.75;
export const MIRE_GAIT = 0.6;
/** Pushed faster than this (px per tick) a hero is flung. */
export const FLUNG_MIN_SPEED = 4;
/** A flung hero's trail direction is read from a tick's movement of at least this (px); a smaller one keeps the last direction. */
export const FLUNG_TRAIL_MIN_STEP = 2;
/** An armed latch that never meets its stun is dropped after this many ticks. */
export const LATCH_TIMEOUT_TICKS = 6;

/**
 * Release length in ticks. Fractional on purpose (slack and burst are 250 ms = 12.5 ticks): the only consumers are view-only
 * progress `u = age / len` (continuous, age is fractional with the render alpha) and `len > integerAge` (whole ticks 0..12 show),
 * so rounding would only stretch or shrink a 250 ms beat by 10 ms and gain nothing.
 */
export function releaseTicks(r: CcRelease, reduced: boolean): number {
  if (r === 'none') return 0;
  return (reduced ? REDUCED_RELEASE_MS : RELEASE_MS[r]) / TICK_MS;
}

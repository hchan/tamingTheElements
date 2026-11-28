
/** Band window maths of the super cinematic (pure, split out of super-view.ts): the rows the band may use, its scale steps and the fighters' swept spans. */

/** Preferred band centre (under the meters) when nothing forces it elsewhere; the band is 160 tall plus 6 px rules. */
export const BAND_HIGH_Y = 200;
export const BAND_H = 160;
/** The band stays between these rows (today's high and low slots): it never covers HUD it did not cover before. */
const BAND_TOP = 117;
const BAND_BOTTOM = 603;
/** Without a tall view the band keeps these rows (today's output). */
export interface BandWindow {
  readonly top: number;
  readonly bottom: number;
  /** The preferred band centre. */
  readonly high: number;
}
export const LANDSCAPE_WINDOW: BandWindow = { top: BAND_TOP, bottom: BAND_BOTTOM, high: BAND_HIGH_Y };
/** Band scale steps, tried largest first: a smaller band fits between two fighters. */
export const BAND_K = [1, 0.85, 0.7, 0.6] as const;
const HEAD_PAD = 12;
const FEET_PAD = 24;
/** The caster counts this much against the foe when the band cannot clear both (it then crosses the foe). */
export const CASTER_WEIGHT = 3;
export const AVOID_PAD = 8;
/** The weather badge row's lower edge: a band reaching above it hides the badge (`tte.band`). */
const WEATHER_LINE_Y = 240;

/** A rectangle in core (1280x720) units. */
export interface Rect {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}
/** A fighter's vertical extent the band must clear, with its weight. */
export interface Span {
  readonly top: number;
  readonly bottom: number;
  readonly w: number;
}
export interface BandSlot {
  readonly y: number;
  readonly k: number;
  readonly ext: number;
  readonly cost: number;
  readonly side: -1 | 0 | 1;
}

/** Half the band plus half a rule at scale `k`. */
export const bandExt = (k: number): number => (BAND_H / 2) * k + 3;


/**
 * The rows a fighter can reach during the cut: `top`/`bottom` is its box (core units, with the caster's dip already applied),
 * `spy` the punch-in anchor row and `zPeak` the peak zoom. A row `r` moves to `spy + (r - spy) z`, linear in z, so z = 1 and z = zPeak bound every frame.
 */
export function sweptSpan(top: number, bottom: number, spy: number, zPeak: number, w: number): Span {
  return {
    top: Math.floor(Math.min(top, spy + (top - spy) * zPeak) - HEAD_PAD),
    bottom: Math.ceil(Math.max(bottom, spy + (bottom - spy) * zPeak) + FEET_PAD),
    w,
  };
}


/** True when a band at (`y`, `k`) reaches above the weather badge row (the badge, chip and call hide then). */
export const bandHidesWeather = (y: number, k: number): boolean => y - bandExt(k) < WEATHER_LINE_Y;


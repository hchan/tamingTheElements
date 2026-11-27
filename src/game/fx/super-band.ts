import { LOGICAL_HEIGHT } from '../boot/viewport';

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
  /** Band scale steps to try (largest first); the phone-portrait window adds bigger steps so the cut reads at a phone's 0.3 px per unit. */
  readonly scales?: readonly number[];
}
export const LANDSCAPE_WINDOW: BandWindow = { top: BAND_TOP, bottom: BAND_BOTTOM, high: BAND_HIGH_Y };
/** Band scale steps, tried largest first: a smaller band fits between two fighters. */
export const BAND_K = [1, 0.85, 0.7, 0.6] as const;
/** Tall view only: bigger steps (the 1280-wide box shows at about 0.3 CSS px per unit on a 390 px phone, so the 160 unit band is a 50 px strip). */
const TALL_K = [1.8, 1.5, 1.25] as const;
const HEAD_PAD = 12;
const FEET_PAD = 24;
/** The caster counts this much against the foe when the band cannot clear both (it then crosses the foe). */
export const CASTER_WEIGHT = 3;
export const AVOID_PAD = 8;
/** The weather badge row's lower edge: a band reaching above it hides the badge (`tte.band`). */
const WEATHER_LINE_Y = 240;
/** Tall view: the band's preferred centre sits this far under the window's top (the 16:9 preference is 200 under a 117 top). */
const TALL_HIGH_DROP = 100;
/** Tall view: gap kept between the band's lower edge and the action bar's top. */
const TALL_BAR_GAP = 8;

/**
 * The rows (screen units, 0 at the top of the view) the band may use. A view no taller than 16:9 keeps `LANDSCAPE_WINDOW`; a tall view
 * (portrait play, `viewH` > 720) uses the clear arena window: under the HUD band (`hudBottom`, which holds the health bars and the SAFE and
 * status chips, and never above the weather badge row) down to the action bar's top (`barTop`). Pure, for tests.
 */
export function bandWindow(viewH: number, hudBottom: number, barTop: number): BandWindow {
  if (!(viewH > LOGICAL_HEIGHT + 0.5)) return LANDSCAPE_WINDOW;
  const top = Math.max(hudBottom, WEATHER_LINE_Y);
  const bottom = Math.max(top + 2 * bandExt(BAND_K[BAND_K.length - 1] ?? 1), barTop - TALL_BAR_GAP);
  return { top, bottom, high: Math.min(top + TALL_HIGH_DROP, (top + bottom) / 2), scales: [...TALL_K, ...BAND_K] };
}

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


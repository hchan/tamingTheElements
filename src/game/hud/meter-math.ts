import { METER_BAR, METER_BARS } from '@core/index';

/** Pure meter math of the Arcade HUD (no Phaser, no DOM); arcade-hud.ts re-exports it. */

/** Hyper meter bar: METER_BARS segments of SEGMENT_W x SEGMENT_H px with SEGMENT_GAP between, under the HUD. */
export const SEGMENT_W = 28;
export const SEGMENT_GAP = 3;
export const METER_W = METER_BARS * SEGMENT_W + (METER_BARS - 1) * SEGMENT_GAP;
/** Gap (px) between a meter's end and its life bar's inner end. */
export const METER_INSET = 0;
/** A full meter pulses its fill once per METER_PULSE_MS (one flash a second: under the WCAG 2.3.1 limit of 3). */
export const METER_PULSE_MS = 1000;

export interface MeterShown {
  value: number;
  /** Ms since the meter became full (counts only while full). */
  full: number;
  /** The player must hold Super to cast it now (`RenderArcade.superHold`); only ever set on a player's side. */
  hold?: boolean;
}

/** Full bars in a meter value. */
export function meterBarsOf(value: number): number {
  return Math.min(METER_BARS, Math.floor(value / METER_BAR));
}

/** The meter in words (never colour alone): MAX when full, the bar count once a bar is full, else the percent of the first bar, the same unit as the action bar's "Super 8%". */
export function meterLabel(value: number): string {
  const bars = meterBarsOf(value);
  if (bars >= METER_BARS) return `${String(bars)} MAX`;
  return bars === 0 ? `${String(fillPercent(value, METER_BAR))}%` : String(bars);
}

/** Whole percent of `full` that `v` fills, clamped to 0..100 (rounded down). */
export function fillPercent(v: number, full: number): number {
  return Math.floor((Math.min(Math.max(v, 0), full) * 100) / full);
}

/** The text beside the meter: `SUPER <label>`, or `SUPER READY` once full (`READY` alone when tight); with `hold`, `HOLD SUPER` (`HOLD`). */
export function meterCaption(value: number, tight: boolean, hold = false): string {
  if (hold && meterBarsOf(value) >= METER_BARS) return tight ? 'HOLD' : 'HOLD SUPER';
  if (meterBarsOf(value) >= METER_BARS) return tight ? 'READY' : 'SUPER READY';
  return `${tight ? '' : 'SUPER '}${meterLabel(value)}`;
}

interface MeterSegment {
  readonly x: number;
  /** Filled width in px (0..SEGMENT_W). */
  readonly fill: number;
  /** Full segments are solid; the one still filling is dashed (CHARGE_DASH). */
  readonly full: boolean;
}

/**
 * Centre y of the SUPER label: level with the segments, but lifted when the boosted phone text (height `textH`) would reach the
 * bench chips, whose top (minus the 2 px frame) is `chipTop`; a 3 px gap is kept, and the label never rises above `floorY`
 * (the life bar's lower edge). Pure.
 */
export function meterLabelY(mid: number, textH: number, chipTop: number, floorY: number): number {
  const lifted = Math.min(mid, chipTop - 2 - 3 - textH / 2);
  return Math.max(lifted, floorY + textH / 2);
}

/** Left edge of a side's meter: team 0 ends METER_INSET before `innerX` (its bar's end toward the centre), team 1 starts as far after it. */
export function meterX(team: number, innerX: number): number {
  return team === 0 ? innerX - METER_INSET - METER_W : innerX + METER_INSET;
}

/** The METER_BARS segments, filling left to right on both sides (one reading direction). */
export function meterSegments(value: number, x: number): MeterSegment[] {
  const out: MeterSegment[] = [];
  for (let i = 0; i < METER_BARS; i++) {
    const part = Math.min(METER_BAR, Math.max(0, value - i * METER_BAR));
    out.push({ x: x + i * (SEGMENT_W + SEGMENT_GAP), fill: Math.floor((part * SEGMENT_W) / METER_BAR), full: part === METER_BAR });
  }
  return out;
}

/** Fill opacity of the meter: steady unless full; a full meter dims for half of each METER_PULSE_MS (steady with reduced motion). */
export function meterFlashAlpha(m: MeterShown, reduced: boolean): number {
  if (reduced || meterBarsOf(m.value) < METER_BARS) return 1;
  return m.full % METER_PULSE_MS < METER_PULSE_MS / 2 ? 1 : 0.35;
}

/** Ready glow strength 0.75..1 for a full Super (bar and action slot): a ~1.2 s breathe; a steady 1 with reduced motion. */
export function readyGlow(timeMs: number, reduced: boolean): number {
  if (reduced) return 1;
  const t = (timeMs % 1200) / 1200;
  return 0.75 + 0.25 * (t < 0.5 ? t * 2 : 2 - t * 2);
}

/** Gold rim round the life bar while SUPER is full: a steady solid edge plus breathing halo layers (grow px, alpha), each scaled by `breathe` (readyGlow). */
export function superRimLayers(breathe: number): { readonly steady: { readonly grow: number; readonly alpha: number }; readonly halo: readonly { readonly grow: number; readonly alpha: number }[] } {
  return { steady: { grow: 2, alpha: 0.95 }, halo: [[7, 0.14], [5, 0.24], [3, 0.38]].map(([grow, alpha]) => ({ grow: grow ?? 0, alpha: (alpha ?? 0) * breathe })) };
}

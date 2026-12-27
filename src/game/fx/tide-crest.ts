import type Phaser from 'phaser';
import { scatter } from './super-area-paint';

/**
 * The foam crest of a Tidal Wave, drawn over its painted wall (`super-area-view.ts`): a row of curls bulging the way the
 * wave travels, a dark trough behind each and spray dragged out behind. The shape carries the direction, not the colour.
 * Everything stays inside the wall's box, so the painted extent is the hit area.
 */

type Box = { readonly x: number; readonly y: number; readonly w: number; readonly h: number };

/** Px of one curl along the wall. */
const CURL = 68;
const FOAM = 0xcfded6;
const TROUGH = 0x07151d;
/** Outline of a curl as (along the curl 0..1, px behind the leading edge); the tip is at 0 behind. */
const CURL_SHAPE: readonly (readonly [number, number])[] = [
  [0, 40], [0.2, 20], [0.44, 5], [0.66, 0], [0.84, 8], [1, 40], [0.8, 24], [0.6, 17], [0.36, 23],
];
/** The dark trough sits this far behind its curl. */
const TROUGH_BACK = 15;
/** Spray streaks: where they start and end behind the leading edge, and half their width. */
const SPRAY_FROM = 30;
const SPRAY_TO = 104;
const SPRAY_HALF = 5;

export interface Crest {
  /** The wall as the sim places it. */
  readonly box: Box;
  /** `box` clipped to the playfield. */
  readonly at: Box;
  /** The way it travels (dir8, cardinal). */
  readonly dir: number;
  /** Varies the raggedness; hold it still under reduced motion. */
  readonly frame: number;
  readonly alpha: number;
  readonly highContrast: boolean;
}

export function drawCrest(g: Phaser.GameObjects.Graphics, c: Crest): void {
  const { box, at, dir } = c;
  const sideways = dir === 0 || dir === 4;
  const forward = dir === 0 || dir === 6 ? 1 : -1;
  const edge = sideways ? box.x + (forward > 0 ? box.w : 0) : box.y + (forward > 0 ? box.h : 0);
  const low = sideways ? at.x : at.y;
  const high = low + (sideways ? at.w : at.h);
  const from = sideways ? at.y : at.x;
  const to = from + (sideways ? at.h : at.w);
  const origin = sideways ? box.y : box.x;
  // The leading edge is past the playfield: the crest has left with it.
  if (forward > 0 ? edge > high + 1 : edge < low - 1) return;
  const point = (along: number, back: number, first: boolean): void => {
    const a = Math.min(to, Math.max(from, along));
    const t = Math.min(high, Math.max(low, edge - forward * back));
    const x = sideways ? t : a;
    const y = sideways ? a : t;
    if (first) g.moveTo(x, y);
    else g.lineTo(x, y);
  };
  const curl = (start: number, shift: number, jitter: number): void => {
    g.beginPath();
    for (let i = 0; i < CURL_SHAPE.length; i++) {
      const [u, back] = CURL_SHAPE[i] as readonly [number, number];
      point(start + u * CURL, back + shift + (back > 0 ? jitter : 0), i === 0);
    }
    g.closePath().fillPath();
  };
  const foam = c.highContrast ? 0xffffff : FOAM;
  const trough = c.highContrast ? 0x000000 : TROUGH;
  for (let i = Math.floor((from - origin) / CURL); origin + i * CURL < to; i++) {
    const start = origin + i * CURL;
    const jitter = 8 * scatter(i, 41 + c.frame);
    const reach = 0.55 + 0.45 * scatter(i, 43 + c.frame);
    const mid = start + CURL * (0.25 + 0.5 * scatter(i, 44));
    g.fillStyle(trough, 0.62 * c.alpha);
    curl(start, TROUGH_BACK, jitter);
    g.fillStyle(foam, 0.5 * c.alpha);
    g.beginPath();
    point(mid - SPRAY_HALF, SPRAY_FROM, true);
    point(mid + SPRAY_HALF, SPRAY_FROM, false);
    point(mid, SPRAY_FROM + (SPRAY_TO - SPRAY_FROM) * reach, false);
    g.closePath().fillPath();
    g.fillStyle(foam, 0.94 * c.alpha);
    curl(start, 0, jitter);
  }
}

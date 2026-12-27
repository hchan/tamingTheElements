import type Phaser from 'phaser';
import { scatter } from './super-area-paint';

/**
 * The foam crest of a Tidal Wave, drawn over its painted wall (`super-area-view.ts`): a row of curls bulging the way the
 * wave travels, a dark trough behind each and spray dragged out behind. The shape carries the direction, not the colour.
 * Everything stays inside the wall's box, so the painted extent is the hit area.
 */

type Box = { readonly x: number; readonly y: number; readonly w: number; readonly h: number };

/** Px between curls along the wall; each is wider than that by its own amount, so they overlap unevenly. */
const CURL = 68;
const FOAM = 0xcfded6;
const TROUGH = 0x07151d;
/** Outline of a curl as (along the curl 0..1, px behind the leading edge); the tip is at 0 behind. */
const CURL_SHAPE: readonly (readonly [number, number])[] = [
  [0, 40], [0.12, 25], [0.2, 23], [0.3, 11], [0.46, 5], [0.66, 0], [0.76, 9], [0.82, 7], [1, 38], [0.84, 26], [0.74, 27], [0.6, 16], [0.48, 22], [0.34, 24], [0.22, 35],
];
/** The dark trough sits this far behind its curl. */
const TROUGH_BACK = 15;
/** Spray thrown off each curl: flecks from here to here behind the leading edge, smaller and fainter the further back. */
const FLECKS = 5;
const FLECK_FROM = 30;
const FLECK_TO = 104;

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
  const foam = c.highContrast ? 0xffffff : FOAM;
  const trough = c.highContrast ? 0x000000 : TROUGH;
  const first = Math.floor((from - origin) / CURL) - 1;
  const curls = (back: number, colour: number, alpha: number): void => {
    g.fillStyle(colour, alpha);
    for (let i = first; origin + i * CURL < to; i++) {
      const width = CURL * (0.85 + 0.65 * scatter(i, 41));
      const depth = 0.65 + 0.6 * scatter(i, 42);
      // About half the curls run on the leading edge itself; the rest lag, so the front is ragged.
      const lag = Math.max(0, scatter(i, 45) - 0.5) * 30;
      const jitter = 7 * scatter(i, 46 + c.frame);
      const start = origin + i * CURL;
      if (start + width <= from) continue;
      g.beginPath();
      for (let k = 0; k < CURL_SHAPE.length; k++) {
        const [u, behind] = CURL_SHAPE[k] as readonly [number, number];
        point(start + u * width, back + lag + (behind > 0 ? behind * depth + jitter : 0), k === 0);
      }
      g.closePath().fillPath();
    }
  };
  /** Torn flecks, drawn long in the way of travel. */
  const spray = (): void => {
    for (let i = first + 1; origin + i * CURL < to; i++) {
      for (let k = 0; k < FLECKS; k++) {
        const along = origin + (i + scatter(i, 50 + k)) * CURL;
        const far = (k + scatter(i, 60 + k + c.frame)) / FLECKS;
        const back = FLECK_FROM + (FLECK_TO - FLECK_FROM) * far;
        const half = 1.5 + 4 * (1 - far) * scatter(i, 70 + k);
        const long = 5 + 11 * scatter(i, 80 + k);
        if (along < from || along > to) continue;
        g.fillStyle(foam, (0.62 - 0.4 * far) * c.alpha);
        g.beginPath();
        point(along, back - long * 0.4, true);
        point(along + half, back, false);
        point(along, back + long, false);
        point(along - half, back + 2, false);
        g.closePath().fillPath();
      }
    }
  };
  curls(TROUGH_BACK, trough, 0.55 * c.alpha);
  spray();
  curls(0, foam, 0.88 * c.alpha);
}

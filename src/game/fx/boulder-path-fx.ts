import type Phaser from 'phaser';
import { DUST_COLOR, ROLL_TICKS } from './quarrak-fx';

/**
 * Boulder Roll path marker (ability-cast-cues idea), view only: the moment the cast is read, a dashed ground line with an
 * arrowhead shows the lane the boulder will grind along and where it stops, in the dust colour with a dark underlay so it
 * reads on any floor. It pulses for the first ticks, then fades as the roll catches up. Same geometry as `boulderRoll`
 * (quarrak-fx.ts: starts 90 px out, ends 300 px out, ground line 22 px below the caster centre). Pure: no Phaser state, no
 * Math.random. Reduced motion holds a steady alpha for the whole life, with no pulse.
 */
export const PATH_START = 60;
export const PATH_END = 300;
export const PATH_DASH = 16;
export const PATH_GAP = 10;
export const PATH_PULSE_TICKS = 12;
export const PATH_STEADY_ALPHA = 0.6;

export interface PathFx {
  /** Dashes as [x0, y0, x1, y1]. */
  readonly dashes: readonly (readonly [number, number, number, number])[];
  /** Arrowhead triangle, x,y pairs (6 numbers). */
  readonly head: readonly [number, number, number, number, number, number];
  readonly alpha: number;
}

/** The marker `age` view ticks after the cast from caster centre (x, y); undefined outside 0..ROLL_TICKS. */
export function boulderPath(x: number, y: number, dir: number, age: number, reduced: boolean): PathFx | undefined {
  if (age < 0 || age > ROLL_TICKS) return undefined;
  const side = dir >= 3 && dir <= 5 ? -1 : 1;
  const gy = y + 22;
  const dashes: [number, number, number, number][] = [];
  for (let d = PATH_START; d < PATH_END - 22; d += PATH_DASH + PATH_GAP) {
    const e = Math.min(d + PATH_DASH, PATH_END - 22);
    dashes.push([x + side * d, gy, x + side * e, gy]);
  }
  const tip = x + side * PATH_END;
  const head = [tip, gy, tip - side * 22, gy - 11, tip - side * 22, gy + 11] as const;
  let alpha = PATH_STEADY_ALPHA;
  if (!reduced) {
    const fade = 1 - Math.max(0, age - PATH_PULSE_TICKS) / (ROLL_TICKS - PATH_PULSE_TICKS);
    alpha = (age < PATH_PULSE_TICKS && Math.floor(age / 3) % 2 === 1 ? 0.75 : 1) * fade;
  }
  return { dashes, head, alpha };
}

/** Paints the marker: dark underlay, then the dust-coloured dashes and arrowhead. */
export function paintBoulderPath(gfx: Phaser.GameObjects.Graphics, f: PathFx): void {
  for (const [color, width, a] of [[0x000000, 6, 0.5], [DUST_COLOR, 3, 0.95]] as const) {
    gfx.lineStyle(width, color, f.alpha * a);
    for (const [x0, y0, x1, y1] of f.dashes) gfx.lineBetween(x0, y0, x1, y1);
  }
  const [a, b, c, d, e, h] = f.head;
  gfx.fillStyle(0x000000, f.alpha * 0.5).fillTriangle(a + 1, b + 2, c + 1, d + 2, e + 1, h + 2);
  gfx.fillStyle(DUST_COLOR, f.alpha * 0.95).fillTriangle(a, b, c, d, e, h);
}

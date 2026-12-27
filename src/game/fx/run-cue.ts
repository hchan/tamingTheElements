import { SimEventKind, type SimEvent } from '@core/index';
import { hash01 } from './grim-fx';

/**
 * Pure shapes and rules of the Run cues (the switched-off boost and stun break): a ragged streak behind a boosted run, two
 * still chevrons in its place under reduced motion, and a ring of broken shards where a hero broke out of a stun. All three
 * differ by shape, not only colour. View only; drawn by `run-cue-view.ts`.
 */

/** One filled triangle. */
export interface Mark {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly color: number;
  readonly alpha: number;
}

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** How long the break shards stay, in view ticks (20 ms each). */
export const BREAK_LIFE_TICKS = 24;
const GROW_TICKS = 8;
/** Ash and iron; white on the dark outline under high contrast. */
const ASH = 0xcbc4b3;
const IRON = 0x9a9284;
const BONE = 0xded7c4;
const WHITE = 0xffffff;

/**
 * Who broke free this tick: a `runStarted` of a hero stunned after the last tick, with no `recovered` for it in the same
 * batch (a stun that runs out on the tick of the press reports `recovered` first; a broken one only on the next tick).
 */
export function breakIds(events: readonly SimEvent[], wasStunned: ReadonlySet<number>): number[] {
  const out: number[] = [];
  for (const e of events) {
    if (e.kind !== SimEventKind.runStarted || !wasStunned.has(e.sourceId)) continue;
    if (events.some((r) => r.kind === SimEventKind.recovered && r['id'] === e.sourceId)) continue;
    out.push(e.sourceId);
  }
  return out;
}

/** A wedge from the two ends of its base (`width` across the unit direction `ux, uy`) to a tip `len` further along it. */
function wedge(x: number, y: number, ux: number, uy: number, width: number, len: number, color: number, alpha: number): Mark {
  const hx = (-uy * width) / 2;
  const hy = (ux * width) / 2;
  return { x0: x + hx, y0: y + hy, x1: x - hx, y1: y - hy, x2: x + ux * len, y2: y + uy * len, color, alpha };
}

const ROWS: readonly { readonly across: number; readonly len: number }[] = [
  { across: -0.62, len: 0.8 }, { across: -0.24, len: 1.25 }, { across: 0.16, len: 0.7 }, { across: 0.52, len: 1.1 }, { across: 0.86, len: 0.75 },
];
const SPECKS = 10;

/**
 * The streak behind a hero moving along the unit direction `ux, uy`: five broken, tapered strokes and loose grain, all on
 * the side it came from. `phase` reseeds the raggedness.
 */
export function streakMarks(box: Box, ux: number, uy: number, phase: number, highContrast: boolean): Mark[] {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const along = (Math.abs(ux) * box.w + Math.abs(uy) * box.h) / 2;
  const across = (Math.abs(uy) * box.w + Math.abs(ux) * box.h) / 2;
  const reach = Math.max(box.w, box.h) * 0.6;
  const bx = -ux;
  const by = -uy;
  const at = (back: number, side: number): readonly [number, number] => [cx + bx * back - uy * side, cy + by * back + ux * side];
  const out: Mark[] = [];
  for (const [i, row] of ROWS.entries()) {
    const n = phase * 17 + i;
    const side = row.across * across + (hash01(n, 1) - 0.5) * 6;
    const start = along * 0.45 + hash01(n, 2) * 10;
    const len = row.len * reach * (0.85 + hash01(n, 3) * 0.3);
    const width = 7 + hash01(n, 4) * 3;
    const color = highContrast ? WHITE : i % 2 === 0 ? ASH : IRON;
    const [ax, ay] = at(start, side);
    out.push(wedge(ax, ay, bx, by, width, len * 0.58, color, highContrast ? 1 : 0.85));
    const [tx, ty] = at(start + len * 0.68, side + (hash01(n, 5) - 0.5) * 5);
    out.push(wedge(tx, ty, bx, by, width * 0.55, len * 0.36, color, highContrast ? 1 : 0.6));
  }
  for (let i = 0; i < SPECKS; i++) {
    const n = phase * 23 + i;
    const [x, y] = at(along * 0.5 + hash01(n, 6) * reach * 1.2, (hash01(n, 7) - 0.5) * across * 2);
    out.push(wedge(x, y, bx, by, 3, 3 + hash01(n, 8) * 3, highContrast ? WHITE : IRON, 0.8));
  }
  return out;
}

/** A thick stroke from `a` to `b` as two triangles. */
function stroke(ax: number, ay: number, bx: number, by: number, width: number, color: number, alpha: number): Mark[] {
  const d = Math.max(1, Math.sqrt((bx - ax) ** 2 + (by - ay) ** 2));
  const hx = (-(by - ay) / d) * (width / 2);
  const hy = ((bx - ax) / d) * (width / 2);
  return [
    { x0: ax + hx, y0: ay + hy, x1: ax - hx, y1: ay - hy, x2: bx + hx, y2: by + hy, color, alpha },
    { x0: ax - hx, y0: ay - hy, x1: bx - hx, y1: by - hy, x2: bx + hx, y2: by + hy, color, alpha },
  ];
}

/** Reduced motion: two still chevrons at the hero's feet, behind it, pointing the way it runs (`west` or east). */
export function chevronMarks(box: Box, west: boolean, highContrast: boolean): Mark[] {
  const dir = west ? -1 : 1;
  const y = box.y + box.h - 12;
  const color = highContrast ? WHITE : ASH;
  const out: Mark[] = [];
  for (let i = 0; i < 2; i++) {
    const apex = box.x + box.w / 2 - dir * (box.w * 0.42 + i * 16);
    out.push(...stroke(apex - dir * 11, y - 12, apex, y, 6, color, 0.95), ...stroke(apex, y, apex - dir * 11, y + 12, 6, color, 0.95));
  }
  return out;
}

const SHARDS = 7;

/**
 * The break: a ring of jagged, uneven shards around a hero of radius `r`, `age` view ticks after it broke free. It bursts
 * outwards and fades; under reduced motion it stays where it is and only fades. Empty once its life is over.
 */
export function shardMarks(cx: number, cy: number, r: number, age: number, reducedMotion: boolean, highContrast: boolean): Mark[] {
  if (age < 0 || age >= BREAK_LIFE_TICKS) return [];
  const grow = reducedMotion ? 1 : 0.65 + 0.55 * Math.min(1, age / GROW_TICKS);
  const radius = r * grow;
  const alpha = 1 - (age / BREAK_LIFE_TICKS) ** 2;
  const out: Mark[] = [];
  for (let i = 0; i < SHARDS; i++) {
    const a = ((i + (hash01(i, 11) - 0.5) * 0.5) * Math.PI * 2) / SHARDS;
    const half = 0.16 + hash01(i, 12) * 0.14;
    const inner = radius * (0.82 + hash01(i, 13) * 0.14);
    const outer = radius * (1.18 + hash01(i, 14) * 0.3);
    out.push({
      x0: cx + Math.cos(a - half) * inner, y0: cy + Math.sin(a - half) * inner,
      x1: cx + Math.cos(a + half) * (inner * 1.08), y1: cy + Math.sin(a + half) * (inner * 1.08),
      x2: cx + Math.cos(a + half * 0.3) * outer, y2: cy + Math.sin(a + half * 0.3) * outer,
      color: highContrast ? WHITE : i % 2 === 0 ? BONE : IRON, alpha,
    });
  }
  return out;
}

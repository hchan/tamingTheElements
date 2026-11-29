import type { Element } from '@core/index';
import { MARK_STYLE, type MarkShape } from './hit-mark';

/**
 * Defender debris (QA r40 "ember or rock shard layer tied to the defender element"): on a plain hit the VICTIM sheds a few pieces
 * of its own element, thrown along the blow, on top of the attacker's contact mark. Fire foes shed embers that rise, water foes
 * droplets that fall, earth foes rock chips that drop hard, air foes thin wisps that hang, void foes violet shards. Pure geometry and
 * a fixed direction table (no RNG, no trig): the same hit always sheds the same pieces. View-only; reduced motion draws none.
 */
export const DEBRIS_MS = 480;
/** Pieces shed by hit strength (light, medium, heavy, super). */
export const DEBRIS_BY_STRENGTH = [2, 4, 6, 8] as const;
export const DEBRIS_POOL = 28;

/** Unit directions (x along the blow, y up is negative) the pieces leave in, cycled by index. */
const DIRS: ReadonlyArray<readonly [number, number]> = [
  [0.97, -0.26], [0.87, -0.5], [0.7, -0.7], [0.94, 0.34], [0.5, -0.87], [0.8, 0.6], [0.26, -0.97], [0.6, -0.8],
];
/** Gravity in px over a piece's life, and how far the pieces fly (px) per element. */
const PHYSICS: Readonly<Record<Element, { readonly gravity: number; readonly reach: number }>> = {
  fire: { gravity: -26, reach: 54 },
  water: { gravity: 44, reach: 50 },
  earth: { gravity: 70, reach: 36 },
  air: { gravity: 0, reach: 70 },
  void: { gravity: -8, reach: 48 },
};

export interface DebrisPiece {
  /** Offset from the hit point, px. */
  readonly dx: number;
  readonly dy: number;
  readonly alpha: number;
  /** Half-size of the piece, px. */
  readonly size: number;
  readonly shape: MarkShape;
  readonly body: number;
  readonly core: number;
  readonly rim: number;
}

/** How many pieces a hit of `strength` sheds (clamped to 0..3, bad values count as 0). */
export function debrisCount(strength: number): number {
  const s = Number.isFinite(strength) ? Math.min(3, Math.max(0, Math.floor(strength))) : 0;
  return DEBRIS_BY_STRENGTH[s] ?? 2;
}

/** Piece `index` of an `element` hit `ageMs` in, thrown towards `sign` (-1 left, 1 right); undefined once it is over or for a bad age. */
export function debrisPiece(element: Element, index: number, ageMs: number, sign: number, strength = 1): DebrisPiece | undefined {
  if (!Number.isFinite(ageMs) || ageMs < 0 || ageMs >= DEBRIS_MS) return undefined;
  const t = ageMs / DEBRIS_MS;
  const dir = DIRS[((index % DIRS.length) + DIRS.length) % DIRS.length] ?? DIRS[0];
  const ph = PHYSICS[element];
  const style = MARK_STYLE[element];
  const run = ph.reach * (0.7 + 0.1 * (index % 4) + 0.08 * Math.min(3, Math.max(0, strength))) * (1 - (1 - t) * (1 - t));
  const s = sign < 0 ? -1 : 1;
  return {
    dx: (dir?.[0] ?? 1) * run * s,
    dy: (dir?.[1] ?? 0) * run + ph.gravity * t * t,
    alpha: t < 0.55 ? 1 : 1 - (t - 0.55) / 0.45,
    size: (element === 'air' ? 2.2 : 3.4 - 0.3 * (index % 3)) * (1 - 0.35 * t),
    shape: style.shape,
    body: style.body,
    core: style.core,
    rim: style.rim,
  };
}

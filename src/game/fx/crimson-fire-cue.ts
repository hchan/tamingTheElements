import { hash01 } from './grim-fx';

/**
 * Crimson Fire cast cue (view only): the bolt's 80x40 hit box is wider than its see-through sprite, so on the cast a dim red
 * wedge fans out in front of the caster over the box's reach, with embers. The ability has no sim cast event, so the view reads a
 * rise of the action-bar slot's `readyTick` (as the roster24 casts do). Pure geometry; reduced motion draws one still wedge.
 */
export const CRIMSON_SPRITE = 'crimsonFire';
export const CRIMSON_TICKS = 12;
export const CRIMSON_COLOR = 0xd8481f;
const REACH = 80;
const HALF_WIDTH = 20;

export interface CrimsonFan {
  /** Wedge corners: the muzzle point and the two far corners of the hit box. */
  readonly tri: readonly { x: number; y: number }[];
  readonly embers: readonly { x: number; y: number; r: number }[];
  readonly alpha: number;
}

/** The cue `age` view ticks after the cast at (x, y) facing dir8 `dir` (0 east, 4 west); undefined once over or before it. */
export function crimsonFan(x: number, y: number, dir: number, age: number, reduced: boolean): CrimsonFan | undefined {
  if (age < 0 || age > CRIMSON_TICKS) return undefined;
  const side = dir >= 3 && dir <= 5 ? -1 : 1;
  const t = reduced ? 0.5 : age / CRIMSON_TICKS;
  const reach = REACH * (reduced ? 1 : Math.min(1, t * 2.5));
  const mx = x + side * 14;
  const tri = [
    { x: mx, y },
    { x: mx + side * reach, y: y - HALF_WIDTH },
    { x: mx + side * reach, y: y + HALF_WIDTH },
  ];
  const embers: { x: number; y: number; r: number }[] = [];
  if (!reduced) {
    for (let i = 0; i < 6; i++) {
      const f = hash01(i, 71);
      embers.push({ x: mx + side * reach * f, y: y + (hash01(i, 72) - 0.5) * 2 * HALF_WIDTH * f - t * 6, r: 1.2 + hash01(i, 73) * 1.3 });
    }
  }
  return { tri, embers, alpha: reduced ? 0.6 : 1 - t * 0.8 };
}

/** Minimal slice of Phaser Graphics the painter uses (keeps the painter unit-testable). */
export interface CrimsonPen {
  fillStyle(color: number, alpha: number): CrimsonPen;
  fillTriangle(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number): CrimsonPen;
  fillCircle(x: number, y: number, r: number): CrimsonPen;
}

/** Paints a fan onto the glow (additive) layer. */
export function paintCrimsonFan(glow: CrimsonPen, f: CrimsonFan): void {
  const [a, b, c] = f.tri;
  if (!a || !b || !c) return;
  glow.fillStyle(CRIMSON_COLOR, 0.55 * f.alpha).fillTriangle(a.x, a.y, b.x, b.y, c.x, c.y);
  for (const e of f.embers) glow.fillStyle(0xffb060, 0.85 * f.alpha).fillCircle(e.x, e.y, e.r);
}

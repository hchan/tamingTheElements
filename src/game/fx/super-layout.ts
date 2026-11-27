import { LOGICAL_WIDTH } from '../boot/viewport';
import { bandExt, type Rect } from './super-band';

/** Portrait and title placement of the super cinematic (pure, split out of super-view.ts). */

export const PORTRAIT_PX = 140;
export const PORTRAIT_X = 120;
/** The free width between the two portrait cards (1280 box): the title never reaches past it, so it is not clipped at a phone's edge (QA r21). */
export const NAME_SAFE_W = LOGICAL_WIDTH - 2 * (PORTRAIT_X + (PORTRAIT_PX + 16) / 2 + 12);

/** Font size that fits a title `width` px wide at `base` px into `safe` px: shrinks, never grows, never below 40% of `base`. */
export function fitTitlePx(base: number, width: number, safe: number): number {
  if (width <= safe || width <= 0) return base;
  return Math.max(Math.round(base * 0.4), Math.floor((base * safe) / width));
}

const meets = (a: Rect, b: Rect): boolean => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/** The portrait's centre column: today's inset, or just clear of the screen edge for the big tall-view bands (k above 1). */
export function portraitCx(side: number, k: number): number {
  const inset = k > 1 ? Math.max(PORTRAIT_X, Math.min(133 * k, bandExt(k) + 8) + 10) : PORTRAIT_X;
  return side < 0 ? inset : LOGICAL_WIDTH - inset;
}

/** The title's centre column and free width: today's for k up to 1, else the span between the portrait's inner edge and the far edge (tall view). */
export function bigTitleBox(side: number, k: number, portraitOn: boolean): { cx: number; w: number } {
  const edge = 40;
  if (!portraitOn) return { cx: LOGICAL_WIDTH / 2, w: LOGICAL_WIDTH - 2 * edge };
  const inner = side < 0 ? portraitCx(side, k) + Math.min(133 * k, bandExt(k) + 8) + 12 : edge;
  const outer = side < 0 ? LOGICAL_WIDTH - edge : portraitCx(side, k) - Math.min(133 * k, bandExt(k) + 8) - 12;
  return { cx: (inner + outer) / 2, w: outer - inner };
}

/** The portrait's glow square (side -1 left, 1 right), centred on the band. */
export function portraitRect(side: number, y: number, k: number): Rect {
  const r = Math.min(133 * k, bandExt(k) + 8);
  const cx = portraitCx(side, k);
  return { x0: cx - r, y0: y - r, x1: cx + r, y1: y + r };
}

/** The caster's side if its portrait clears every `avoid` rect, else the other side if that clears, else 0 (no portrait). */
export function portraitSide(casterSide: -1 | 1, y: number, k: number, avoid: readonly Rect[]): -1 | 0 | 1 {
  const clear = (s: number): boolean => avoid.every((a) => !meets(portraitRect(s, y, k), a));
  if (clear(casterSide)) return casterSide;
  return clear(-casterSide) ? (-casterSide as -1 | 1) : 0;
}

/** Half the width the title may use at band row `y`: the safe width, narrowed to keep 12 px off an avoid rect the band reaches. */
export function nameHalfWidth(y: number, ext: number, avoid: readonly Rect[]): number {
  let d = Infinity;
  for (const a of avoid) {
    if (a.y1 <= y - ext || a.y0 >= y + ext) continue;
    d = Math.min(d, a.x0 > LOGICAL_WIDTH / 2 ? a.x0 - LOGICAL_WIDTH / 2 : a.x1 < LOGICAL_WIDTH / 2 ? LOGICAL_WIDTH / 2 - a.x1 : 0);
  }
  return Math.max(0, Math.min(NAME_SAFE_W / 2, d - 12));
}

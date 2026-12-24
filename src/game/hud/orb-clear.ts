/**
 * Keeps the floating damage numbers off the magic orbs (dark `withMagic`): a number that would cross an orb row is drawn under it,
 * so both stay readable. `MagicOrbsView` publishes the rows under `ORB_RECTS_KEY` only once a match has shown magic; with no rows
 * published nothing here moves anything. Pure, render-only.
 */
import type { HudRect } from './damage-number-math';

/** The shared registry key: the drawn orb rows, one per team, in HUD px. Absent while no orbs are drawn. */
export const ORB_RECTS_KEY = 'tte.orbRects';
/** Gap (HUD px) a moved number keeps from what it moved under. */
export const ORB_CLEAR_GAP = 6;

/**
 * How far down the box (`left`, `top`, `w`, `h`) moves to clear the orb rows, and then anything in `taken` it would land on; 0 when
 * it is not on the orbs. It only ever moves down.
 */
export function orbDrop(orbs: readonly HudRect[], left: number, top: number, w: number, h: number, gap: number, taken: readonly HudRect[] = []): number {
  let y = top;
  const hits = (r: HudRect): boolean => left < r.x + r.w && left + w > r.x && y < r.y + r.h + gap && y + h > r.y - gap;
  for (const r of orbs) if (hits(r)) y = r.y + r.h + gap;
  if (y === top) return 0;
  for (let moved = true; moved; ) {
    moved = false;
    for (const r of taken) {
      if (!hits(r)) continue;
      y = r.y + r.h + gap;
      moved = true;
    }
  }
  return y - top;
}

/** A drawn number in the arena (world px). */
export interface WorldText {
  readonly x: number;
  readonly y: number;
  readonly originX: number;
  readonly originY: number;
  readonly displayWidth: number;
  readonly displayHeight: number;
  setPosition(x: number, y: number): unknown;
}

/**
 * The same rule for the arena's own numbers (the white pops and the gold super number), which the HUD draws its orbs over: the orb
 * rows are mapped from HUD px (`frame`) into the camera's world view. Numbers off the orbs keep their place.
 */
export function dropTextsBelowOrbs(texts: readonly WorldText[], orbs: readonly HudRect[], view: HudRect, frame: HudRect): void {
  const sx = view.w / frame.w;
  const sy = view.h / frame.h;
  const rows = orbs.map((r) => ({ x: view.x + (r.x - frame.x) * sx, y: view.y + (r.y - frame.y) * sy, w: r.w * sx, h: r.h * sy }));
  const gap = ORB_CLEAR_GAP * sy;
  const boxOf = (t: WorldText): { x: number; y: number; w: number; h: number } => ({ x: t.x - t.displayWidth * t.originX, y: t.y - t.displayHeight * t.originY, w: t.displayWidth, h: t.displayHeight });
  const taken: HudRect[] = [];
  const crossing: WorldText[] = [];
  for (const t of texts) {
    const b = boxOf(t);
    if (orbDrop(rows, b.x, b.y, b.w, b.h, gap) === 0) taken.push(b);
    else crossing.push(t);
  }
  for (const t of crossing) {
    const b = boxOf(t);
    const d = orbDrop(rows, b.x, b.y, b.w, b.h, gap, taken);
    t.setPosition(t.x, t.y + d);
    b.y += d;
    taken.push(b);
  }
}

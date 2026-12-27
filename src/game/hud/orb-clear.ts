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

const crosses = (r: HudRect, left: number, top: number, w: number, h: number, gap: number): boolean =>
  left < r.x + r.w && left + w > r.x && top < r.y + r.h + gap && top + h > r.y - gap;

/** The first y at or below `top` where the box is clear of everything in `taken`. */
function pastTaken(taken: readonly HudRect[], left: number, top: number, w: number, h: number, gap: number): number {
  let y = top;
  for (let moved = true; moved; ) {
    moved = false;
    for (const r of taken) {
      if (!crosses(r, left, y, w, h, gap)) continue;
      y = r.y + r.h + gap;
      moved = true;
    }
  }
  return y;
}

/**
 * How far down the box (`left`, `top`, `w`, `h`) moves to clear the orb rows, and then anything in `taken` it would land on; 0 when
 * it is not on the orbs. It only ever moves down.
 */
export function orbDrop(orbs: readonly HudRect[], left: number, top: number, w: number, h: number, gap: number, taken: readonly HudRect[] = []): number {
  let y = top;
  for (const r of orbs) if (crosses(r, left, y, w, h, gap)) y = r.y + r.h + gap;
  return y === top ? 0 : pastTaken(taken, left, y, w, h, gap) - top;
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

/** A pooled arena number. `under` is set once it has been sent below the orbs; whoever reuses the slot clears it. */
export interface WorldNumber {
  readonly text: WorldText;
  under?: boolean;
}

/**
 * The same rule for the arena's own numbers (the white pops and the gold super number), which the HUD draws its orbs and the rest
 * of its top over (`orbs`, top to bottom, is every rect to stay under): the rects are mapped from HUD px (`frame`) into the camera's world view. A pop shrinks and rises as it ages, so one sent below the
 * orbs stays there for its life rather than jumping back over them. Numbers that never cross the orbs keep their place.
 */
export function dropTextsBelowOrbs(numbers: readonly WorldNumber[], orbs: readonly HudRect[], view: HudRect, frame: HudRect): void {
  const sx = view.w / frame.w;
  const sy = view.h / frame.h;
  const rows = orbs.map((r) => ({ x: view.x + (r.x - frame.x) * sx, y: view.y + (r.y - frame.y) * sy, w: r.w * sx, h: r.h * sy }));
  const gap = ORB_CLEAR_GAP * sy;
  const rowsEnd = Math.max(...rows.map((r) => r.y + r.h));
  const taken: HudRect[] = [];
  const crossing: { t: WorldText; b: { x: number; y: number; w: number; h: number }; d: number }[] = [];
  for (const n of numbers) {
    const t = n.text;
    const b = { x: t.x - t.displayWidth * t.originX, y: t.y - t.displayHeight * t.originY, w: t.displayWidth, h: t.displayHeight };
    // A number already sent below counts from anywhere above the row.
    const d = orbDrop(rows, b.x, b.y, b.w, n.under ? Math.max(b.h, rowsEnd - b.y) : b.h, gap);
    if (d === 0) {
      taken.push(b);
      continue;
    }
    n.under = true;
    crossing.push({ t, b, d });
  }
  for (const { t, b, d } of crossing) {
    const y = pastTaken(taken, b.x, b.y + d, b.w, b.h, gap);
    t.setPosition(t.x, t.y + y - b.y);
    taken.push({ ...b, y });
  }
}

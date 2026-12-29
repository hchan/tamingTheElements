/**
 * Which wall a bouncing hero hit. The sim only says that it bounced (`wallBounced`), so the wall is read from the hero's sim
 * box against the playfield and its last tick of movement: neither the foe's side nor the drawn facing says it. Pure, no
 * allocation.
 */

/** How far off a wall a hit hero may be on the frame its bounce is first seen (one bounced tick or two, or a push-apart). */
export const WALL_REACH_PX = 24;

/**
 * One axis: the wall (sign: -1 low side, +1 high side) times how sure the contact is (4 arrived against it on this tick,
 * 3 already leaving it, 2 held flush, 1 near it), 0 for none. `lowGap` and `highGap` are the px between the box and the two
 * walls, `move` the last tick's movement, `hit` whether the hero is stunned or guarding: the sim also raises `wallBounced`
 * for a lunge, so without a hit only an arrival counts.
 */
export function axisContact(lowGap: number, highGap: number, move: number, hit: boolean): number {
  const side = lowGap <= highGap ? -1 : 1;
  const gap = side < 0 ? lowGap : highGap;
  const toward = move * side;
  if (gap <= 0 && toward > 0) return 4 * side;
  if (!hit || gap > WALL_REACH_PX) return 0;
  if (toward < 0) return 3 * side;
  return (gap <= 0 && move === 0 ? 2 : 1) * side;
}

/** The wall of one axis given both axes' contacts: only the surest axis counts, so an edge the hero slides along does not. */
export function hitWall(axis: number, other: number): number {
  return axis !== 0 && Math.abs(axis) >= Math.abs(other) ? Math.sign(axis) : 0;
}

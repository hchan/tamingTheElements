/**
 * Draw-only facing fix (idea facing-view-draw-toward-foe). The sim re-aims a free hero at the foe every tick, but stun, guard,
 * dash and charge leave the aim stale when the foe crosses over (aim-crossup.test.ts), so the hero was drawn looking away.
 * While the hero cannot act, this picks the side toward the nearest living foe; the sim aim (shots, knockback) is untouched.
 */

/** dir8 on the east half (east, NE, SE) or the west half (west, NW, SW): 0 east, then counter-clockwise on screen. */
const onEast = (d: number): boolean => d === 0 || d === 1 || d === 7;
const onWest = (d: number): boolean => d >= 3 && d <= 5;

/** The x of the nearest living foe of `team` by |dx| from `x`, or NaN with none. `have`, `team` and `simX` are the pose slots' arrays. */
export function nearestFoeX(x: number, team: number, have: ArrayLike<number>, teams: ArrayLike<number>, simX: ArrayLike<number>): number {
  let best = Number.NaN;
  let bestD = Infinity;
  for (let j = 0; j < have.length; j++) {
    if (have[j] !== 1 || teams[j] === team) continue;
    const fx = simX[j] ?? x;
    const d = Math.abs(fx - x);
    if (d < bestD) { bestD = d; best = fx; }
  }
  return best;
}

/**
 * The dir8 to draw for aim `face`. A hero that can act keeps `face`. A hero that cannot (`locked`) and whose aim points
 * to the side away from the foe is drawn east or west toward it; a foe at the same x (or none) keeps the last drawn
 * `face`. A held diagonal retreat is a free hero's choice and never reaches here as `locked`.
 */
export function drawnFacing(face: number, locked: boolean, x: number, foeX: number, lastFace: number): number {
  if (!locked || Number.isNaN(foeX)) return face;
  const dx = foeX - x;
  if (dx === 0) return lastFace;
  if (dx > 0) return onEast(face) ? face : 0;
  return onWest(face) ? face : 4;
}

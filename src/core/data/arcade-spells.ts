/**
 * Archon-style Freeze and Remove spell tuning and pure helpers (slice 1 of ideas/brainstorm/archon-freeze-heal-remove.md).
 * DARK data module: no system, event or SimState reads it yet, so no hash moves and SIM_VERSION is unchanged. Integers only,
 * game ticks (50 Hz) and px. Every value below is an ESTIMATE, not a measurement.
 */
export const ARCHON_SPELLS_ENABLED = false;

/** Freeze duration in ticks (estimate). */
export const FREEZE_TICKS = 40;
/** Freeze reach in px, inclusive on each axis (estimate). */
export const FREEZE_RANGE_X = 480;
export const FREEZE_RANGE_Y = 160;
/** Remove reach in px (estimate). */
export const REMOVE_RANGE = 480;
/** Cooldowns in ticks (estimate). */
export const FREEZE_COOLDOWN = 1250;
export const REMOVE_COOLDOWN = 1250;

/** True when a foe at offset (dx, dy) is inside the Freeze box; edges are inclusive. */
export function freezeInRange(dx: number, dy: number): boolean {
  return Math.abs(dx) <= FREEZE_RANGE_X && Math.abs(dy) <= FREEZE_RANGE_Y;
}

/** One candidate trap for Remove. */
export interface TrapEntry {
  readonly team: number;
  readonly x: number;
  readonly y: number;
}

/**
 * Index of the nearest trap not owned by `team` to (cx, cy) by squared distance. Own-team entries are skipped, ties go to the
 * lowest index (strict `<`), -1 when nothing qualifies.
 */
export function nearestFoeTrap(entries: readonly TrapEntry[], team: number, cx: number, cy: number): number {
  let best = -1;
  let bestD = 0;
  let i = -1;
  for (const e of entries) {
    i++;
    if (e.team === team) continue;
    const dx = e.x - cx;
    const dy = e.y - cy;
    const d = dx * dx + dy * dy;
    if (best < 0 || d < bestD) {
      best = i;
      bestD = d;
    }
  }
  return best;
}

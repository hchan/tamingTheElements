/** qa-r118: lane and strike chevrons sit under or over a fighter standing in the hazard box; they dim so neither hides the other. */
export const FOE_OVERLAP_FACTOR = 0.45;

export interface OverlapBox { x: number; y: number; w: number; h: number }

/** True when the two boxes share any area. Pure. */
export function boxesOverlap(a: OverlapBox, b: OverlapBox): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** Glyph alpha: lowered to `FOE_OVERLAP_FACTOR` of itself while the glyph overlaps a fighter's box, unchanged otherwise. Pure. */
export function foeOverlapAlpha(alpha: number, overlaps: boolean): number {
  return overlaps ? alpha * FOE_OVERLAP_FACTOR : alpha;
}

/** True when `box` overlaps any character that `each` visits and `live` accepts (benched and dead fighters do not count). */
export function overlapsFighter(each: (fn: (c: OverlapBox & { flags: number }) => void) => void, live: (flags: number) => boolean, box: OverlapBox): boolean {
  let hit = false;
  each((c) => { if (live(c.flags) && boxesOverlap(box, c)) hit = true; });
  return hit;
}

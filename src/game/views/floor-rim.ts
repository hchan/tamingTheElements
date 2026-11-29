/**
 * Rim light for heroes that blend into their floor (QA r57): Kindrel on the lava (fire) floor, Nykra (slightly translucent) on the Void floor, Abyssor on the water floor.
 * Display only: it re-uses the soft halo behind the sprite with a tint that contrasts with that floor.
 */
export interface FloorRim {
  readonly tint: number;
  readonly alpha: number;
}

const FLOOR_RIM: Readonly<Record<string, Readonly<Record<string, FloorRim>>>> = {
  fire: { kindrel: { tint: 0xbfe8ff, alpha: 0.55 } },
  void: { nykra: { tint: 0xe6d2ff, alpha: 0.6 } },
  water: { abyssor: { tint: 0xffe6b0, alpha: 0.85 } }, // warm amber against the teal floor
};

/** The rim for `sprite` on a floor of `floorElement`, or undefined (most heroes, most floors). */
export function floorRim(sprite: string, floorElement: string | undefined): FloorRim | undefined {
  return floorElement === undefined ? undefined : FLOOR_RIM[floorElement]?.[sprite];
}

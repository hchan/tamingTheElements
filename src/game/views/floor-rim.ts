/**
 * Rim light for heroes that blend into their floor (QA r57): Kindrel on the lava (fire) floor, Nykra (slightly translucent) on the Void floor, Abyssor on the water floor.
 * The roster24 audit (ideas/done/roster24-floor-rim-audit.md) added every pair whose sprite median colour sits within dE 15 (CIELAB) of the floor median
 * with 80% or more of the sprite's opaque pixels within dE 25 of it. Heroes in GLOW_SPRITES (wispera, echo, lavax, hyalia, zephra, umbrel) already
 * draw their own halo and are left out, so Wispera keeps its plain pale halo. The bright air floor is skipped: the halo is additive, so it cannot lift a sprite there.
 * Display only: it re-uses the soft halo behind the sprite with a tint that contrasts with that floor.
 */
interface FloorRim {
  readonly tint: number;
  readonly alpha: number;
}

const COOL_ON_DARK: FloorRim = { tint: 0xbfe8ff, alpha: 0.55 }; // pale ice blue against lava and earth
const WARM_ON_TEAL: FloorRim = { tint: 0xffe6b0, alpha: 0.85 }; // warm amber against the teal floor
const LAVENDER_ON_GREY: FloorRim = { tint: 0xe6d2ff, alpha: 0.6 }; // against the grey Void floor

const FLOOR_RIM: Readonly<Record<string, Readonly<Record<string, FloorRim>>>> = {
  fire: { kindrel: COOL_ON_DARK, abyssor: COOL_ON_DARK, ouroth: COOL_ON_DARK, vortigal: COOL_ON_DARK },
  void: { nykra: LAVENDER_ON_GREY, pax: LAVENDER_ON_GREY },
  water: { abyssor: WARM_ON_TEAL, nykra: WARM_ON_TEAL, vortigal: WARM_ON_TEAL },
  earth: { abyssor: COOL_ON_DARK, brazgor: COOL_ON_DARK, durrok: COOL_ON_DARK, ouroth: COOL_ON_DARK, treenoc: COOL_ON_DARK, vortigal: COOL_ON_DARK },
};

/** Every (floor, hero) pair that has a rim, for tests and the audit. */
export const FLOOR_RIM_PAIRS: readonly (readonly [string, string])[] = Object.entries(FLOOR_RIM).flatMap(
  ([floor, heroes]) => Object.keys(heroes).map((hero) => [floor, hero] as const),
);

/** The rim for `sprite` on a floor of `floorElement`, or undefined (most heroes, most floors). */
export function floorRim(sprite: string, floorElement: string | undefined): FloorRim | undefined {
  return floorElement === undefined ? undefined : FLOOR_RIM[floorElement]?.[sprite];
}

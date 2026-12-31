// Every shipped sound: where it goes, how long it is, its fixed seed and its recipe. `generate.ts` writes them.
import { CUE_RECIPES } from './recipes-cues';
import { FIGHT_RECIPES, type Recipe } from './recipes-fight';

export interface Sound {
  readonly name: string;
  /** Folder under public/assets/. */
  readonly dir: 'snd' | 'audio';
  readonly seconds: number;
  readonly seed: number;
  /** Level against the common loudness, in dB. */
  readonly trim: number;
  readonly recipe: Recipe;
}

const RECIPES = { ...FIGHT_RECIPES, ...CUE_RECIPES } satisfies Record<string, Recipe>;
type Name = keyof typeof RECIPES;

/** Seconds, matching the length the game was tuned to. */
const SECONDS: Readonly<Record<Name, number>> = {
  adrenaline: 1.15, board_room_applause: 6.7, candy_dish_lid: 0.88, capture: 0.96, chaosBolt: 0.89, chaosOrb: 1.08,
  circusOfSlime: 0.81, crimsonFire: 0.55, damage: 0.1, death: 8.2, door_knock_3x: 0.93, entanglingVines: 0.19,
  evilLaugh: 1.8, fade: 0.7, fadeIn: 1.78, fadeOut: 0.14, fireBreath: 0.74, fireCone: 0.92, fireDance: 10, fireHeal: 1.46,
  flame: 0.39, freezing: 0.46, hurricane: 5, iceBlast: 1, iceShard: 1, iceShock: 0.67, laser1: 0.7, laser2: 0.36,
  rockArmour: 0.98, rockBullet: 0.46, rockPellet: 0.82, slimeBlast: 0.21, sonarBlast: 1.03, stealHealth: 0.73, stick: 0.035,
  stranglingBranches: 0.36, swap: 1, victory: 2.9, whoosh: 1.3,
  sfx_air_cleanse: 1.1, sfx_air_hit: 0.74, sfx_earth_cleanse: 1.1, sfx_earth_hit: 0.74, sfx_fire_cleanse: 1.1,
  sfx_fire_hit: 0.74, sfx_water_cleanse: 1.1, sfx_water_hit: 0.74,
};

/** Very frequent or background cues sit a little under the rest. */
const TRIM: Partial<Record<Name, number>> = { damage: -3, fireDance: -4, board_room_applause: -2 };

/** The manifest also asks for crimson fire under its misspelt name: same sound, same seed. */
const ALIASES: Readonly<Record<string, Name>> = { cirmsonFire: 'crimsonFire' };

/** FNV-1a of the name: each sound keeps its seed when others are added. */
const seedOf = (name: string): number => [...name].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

const sound = (name: string, key: Name): Sound => ({
  name,
  dir: key.startsWith('sfx_') ? 'audio' : 'snd',
  seconds: SECONDS[key],
  seed: seedOf(key),
  trim: TRIM[key] ?? 0,
  recipe: RECIPES[key],
});

export const SOUNDS: readonly Sound[] = [
  ...(Object.keys(RECIPES) as Name[]).map((n) => sound(n, n)),
  ...Object.entries(ALIASES).map(([alias, key]) => sound(alias, key)),
];

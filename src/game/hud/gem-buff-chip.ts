/**
 * The HUD status chip of a team's active gem power-up (ideas/brainstorm/element-gems-g4.md). Reads only the sim gem block
 * (`SimState.gems`: GemT.active kind plus one, GemT.until game tick) and the stage element; no new sim events. The chip is a word
 * plus whole seconds (never colour alone) and its bar drains with `remaining`; under reduced motion the HUD already holds the
 * chip steady (`gemBuffView().steady`, no pulse), so this module only reports the state.
 */
import { GEM_T, GEM_TEAM_BASE, GemT } from '@core/index';
import { GEM_POWERUPS } from '../app/gem-powerups';
import { gemElementOfStage } from './gem-taken-view';
import { gemBuffView } from './gem-buff-model';

/** Short chip word per power-up id (the full names are too long for a chip). */
export const GEM_CHIP_WORD: Readonly<Record<string, string>> = {
  'fire-homing': 'HOMING',
  'fire-double': 'DOUBLE',
  'fire-giant': 'GIANT',
  'water-shards': 'SHARDS',
  'water-tidal': 'TIDAL',
  'water-bubble': 'BUBBLE',
  'earth-boulder': 'BOULDER',
  'earth-skin': 'SKIN',
  'earth-quake': 'QUAKE',
  'air-gust': 'GUST',
  'air-tailwind': 'TAILWIND',
  'air-slipstream': 'SLIPSTREAM',
};

/** Structurally a `Raw` of status-icons.ts (a friendly chip with a timer). */
export interface GemChipRaw {
  readonly key: 'gem';
  readonly label: string;
  readonly hostile: false;
  readonly ticksLeft: number;
  readonly remaining: number;
  /** Reduced motion: hold the chip steady (no pulse). */
  readonly steady: boolean;
}

/**
 * The chip for `team`'s active gem buff at game tick `clock`, or null when there is none, the gem block is absent, the stage has
 * no gem element or the buff has ended.
 */
export function gemBuffChip(gems: Int32Array | undefined, team: number, stage: number, clock: number, reducedMotion = false): GemChipRaw | null {
  if (gems === undefined) return null;
  const base = GEM_TEAM_BASE + team * GEM_T;
  const kind = (gems[base + GemT.active] ?? 0) - 1;
  const element = gemElementOfStage(stage);
  if (kind < 0 || element === undefined) return null;
  const power = GEM_POWERUPS[element]?.[kind];
  if (power === undefined) return null;
  const untilTick = gems[base + GemT.until] ?? 0;
  const v = gemBuffView({ powerUpId: power.id, untilTick, nowTick: clock, reducedMotion });
  if (v === null) return null;
  return { key: 'gem', label: GEM_CHIP_WORD[power.id] ?? power.name.toUpperCase(), hostile: false, ticksLeft: untilTick - clock, remaining: v.fill, steady: v.steady };
}

/** Registry key under which the Arena publishes a getter of the live gem block (`() => Int32Array | undefined`) for the HUD chips. */
export const GEMS_REGISTRY_KEY = 'tte.gemsBlock';

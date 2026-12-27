import { compareStrings } from './math/compare';

/** Sim-affecting feature flags. All default off; they must be recorded in the replay header. */
export interface SimFlags {
  /**
   * Arcade only (idea run-boost-and-stun-break-1227, part A): Run lasts RUN_BOOST_TICKS at RUN_BOOST_SPEED_PM of walking
   * speed, both directions, and is ready RUN_BOOST_COOLDOWN_TICKS after it ends.
   */
  readonly experimentalRunBoost: boolean;
  /**
   * Arcade only (same idea, part B): pressing Run while stunned (not by a Super) ends the stun and starts the run
   * (systems/arcade/run.ts).
   */
  readonly experimentalRunStunBreak: boolean;
  /**
   * Reserved, read by no system: the Elemental Advantage Fire Cone has no owner (dead-ability-cleanup). Kept because
   * FLAG_NAMES is sorted and this is bit 0: removing it would move every other flag's bit in the hashed world flags
   * (W.flags) and change the hash of every replay that sets a flag (all Arcade goldens, via rulesetArcade).
   */
  readonly elementalAdvantage: boolean;
  /**
   * TESTER MODE only (see docs/TESTER-MODE.md): grants Capture from chapter 1. Never on in normal play; a match with it
   * on is a cheat match (replays refuse it, balance and golden tooling assert it is off).
   */
  readonly testerCapture: boolean;
  /**
   * The Arcade ruleset (docs/FUN-DESIGN.md): hit-stop, stun, combos, supers. Off means Classic, which must stay
   * bit-identical. The name sorts after every older Classic flag, so no existing Classic flag bit moves
   * (testerCapture sorts after it, but it is never on in a real match).
   */
  readonly rulesetArcade: boolean;
  /**
   * Classic only: the walkable arena ends at the action bar (y 640) instead of the legacy y 720, so a fighter cannot walk
   * behind the bar (KNOWN-BUGS). Off in tests/tools (bit-identical legacy arena); on in real play from the game app.
   * Sorts after every other flag, so no existing flag bit moves.
   */
  readonly walkAboveActionBar: boolean;
  /**
   * Classic only: a swapped-in hero enters where the outgoing one stands instead of at the team start (Arcade always does).
   * Off in tests/tools (bit-identical legacy); on in real play. Sorts last, so no existing flag bit moves.
   */
  readonly walkSwapInPlace: boolean;
  /**
   * Arcade only: crowd control (ideas/done/crowd-control-animations.md): the dazed, iced, downed and silenced statuses
   * (ids 10-13) with per-category diminishing returns (ward status 14). Off in real play until CB5; with it off no CC path
   * touches state, so hashes are unchanged. Sorts last ("wi" after "wa"), so no existing flag bit moves.
   */
  readonly withCrowdControl: boolean;
  /**
   * Arcade only (docs/design/archon-magic.md, slice M2a): the per-team magic pool `ArcadeT.magic`. Dark: no system reads or
   * writes it yet, so with it off the field stays 0. It sorts between withCrowdControl and withOverTime ("withM"), so it
   * shifts the world flag bits of withOverTime, withSummons, withWeather, xTrainingHitStun and yAssist by one (SIM_VERSION 168).
   */
  readonly withMagic: boolean;
  /**
   * Arcade only (ideas/done/hot-dot-abilities.md): over-time statuses burning 18, venom 19 and mending 20 with a pulse
   * system (systems/arcade/over-time.ts). Live in Arcade matches since SIM_VERSION 159 (burning only; the other riders are dark); with it off no over-time path touches state, so hashes are
   * unchanged. Sorts after withCrowdControl ("wiO" > "wiC"), so no existing flag bit moves.
   */
  readonly withOverTime: boolean;
  /**
   * Arcade only (ideas/done/summon-temporary-minions.md): the Ember Moth summon (TrapKind.moth). Dark: no system reads it yet,
   * so hashes are unchanged. Sorts last ("withS" > "withO"), so no existing flag bit moves.
   */
  readonly withSummons: boolean;
  /**
   * Arcade only (ideas/done/dynamic-weather-during-match.md, D3): the sim derives the stage's ambient weather schedule into
   * `SimState.weather` (systems/arcade/ambient-weather-step.ts). Dark: no gameplay effect reads it yet, so combat is identical on or off;
   * off it adds nothing to the hash. Sorts last ("withW" > "withS"), so no existing flag bit moves.
   */
  readonly withWeather: boolean;
  /**
   * Training only (ideas/done/training-combo-trainer-drills-sim.md): a plain hit on a team-1 victim (the practice dummy) always
   * stuns it, ignoring the STUN_IMMUNE window, so a combo drill's dummy never slips out between combos. Off in real play and
   * everywhere else, so no hash changes. Named to sort after "withWeather" ("x" > "w"), so no existing flag bit moves.
   */
  readonly xTrainingHitStun: boolean;
  /**
   * Arcade only (ideas/done/assist-flag-state-block.md, slice S6 of mvc-variable-assist): allocates the assist state block
   * (`SimState.assist`: per-entity variant, per-team cooldown and assist phase). Dark: nothing reads or writes it during a tick yet,
   * and Classic stays empty even with it on. Off it adds nothing to the hash. Sorts last ("y" > "x"), so no existing flag bit moves
   * (flagBit 8192 since withMagic, SIM_VERSION 168; was 4096).
   */
  readonly yAssist: boolean;
  /**
   * Arcade only, measurement only (idea super-chain-damage-cap-1227): turns the dark Super combo life limit on for one match, as
   * SUPER_COMBO_LIFE_CAP_ON (data/arcade.ts) would for all. The game never sets it; the balance tools do through TTE_SIM_FLAGS.
   * Sorts last ("z" > "y"), so no existing flag bit moves; remove it once the limit is live or dropped.
   */
  readonly zSuperComboCap: boolean;
}

export type SimFlagName = keyof SimFlags;

export const DEFAULT_SIM_FLAGS: SimFlags = {
  experimentalRunBoost: false,
  experimentalRunStunBreak: false,
  elementalAdvantage: false,
  testerCapture: false,
  rulesetArcade: false,
  walkAboveActionBar: false,
  walkSwapInPlace: false,
  withCrowdControl: false,
  withMagic: false,
  withOverTime: false,
  withSummons: false,
  withWeather: false,
  xTrainingHitStun: false,
  yAssist: false,
  zSuperComboCap: false,
};

/** Flags that only tester mode may turn on. */
export const TESTER_FLAG_NAMES: readonly SimFlagName[] = ['testerCapture'];

/** True when any tester-only flag is on. */
export function hasTesterFlags(flags: SimFlags): boolean {
  return TESTER_FLAG_NAMES.some((n) => flags[n]);
}

/** Throws when a tester-only flag is on: balance, golden and regression tooling must never run cheat matches. */
export function assertNoTesterFlags(flags: SimFlags): void {
  if (hasTesterFlags(flags)) throw new Error('refusing a tester-mode (cheats) match');
}

/** Every sim flag name in sorted order: the replay header encoding and the world flag bits both follow it. */
export const FLAG_NAMES: readonly SimFlagName[] = Object.keys(DEFAULT_SIM_FLAGS).sort(compareStrings) as SimFlagName[];

/** World flag bits 0..15 are reserved for sim flags; internal world bits start at 16 (see sim/systems/end.ts). */
export const SIM_FLAG_BIT_LIMIT = 16;

/** Bit of a sim flag in world[World.flags]: `1 << index` in FLAG_NAMES. */
export function flagBit(name: SimFlagName): number {
  return 1 << FLAG_NAMES.indexOf(name);
}

/** The enabled sim flags as world flag bits (bit i = FLAG_NAMES[i]). */
export function flagBits(flags: SimFlags): number {
  let bits = 0;
  FLAG_NAMES.forEach((name, i) => {
    if (flags[name]) bits |= 1 << i;
  });
  return bits;
}

/** Inverse of flagBits: the sim flags set in world flag bits (internal bits 16+ are ignored). */
export function flagsFromBits(bits: number): SimFlags {
  const out: Record<SimFlagName, boolean> = { ...DEFAULT_SIM_FLAGS };
  FLAG_NAMES.forEach((name, i) => {
    out[name] = (bits & (1 << i)) !== 0;
  });
  return out;
}

/** Stable encoding: sorted names of enabled flags joined by ','; '' when none are on. */
export function encodeFlags(flags: SimFlags): string {
  return FLAG_NAMES.filter((n) => flags[n]).join(',');
}

/** Inverse of encodeFlags. Throws on unknown names so a replay never silently drops a flag. */
export function decodeFlags(encoded: string): SimFlags {
  const on = new Set<string>();
  for (const part of encoded.split(',')) {
    if (part === '') continue;
    if (!(FLAG_NAMES as readonly string[]).includes(part)) throw new Error(`unknown sim flag: ${part}`);
    on.add(part);
  }
  return {
    experimentalRunBoost: on.has('experimentalRunBoost'),
    experimentalRunStunBreak: on.has('experimentalRunStunBreak'),
    elementalAdvantage: on.has('elementalAdvantage'),
    testerCapture: on.has('testerCapture'),
    rulesetArcade: on.has('rulesetArcade'),
    walkAboveActionBar: on.has('walkAboveActionBar'),
    walkSwapInPlace: on.has('walkSwapInPlace'),
    withCrowdControl: on.has('withCrowdControl'),
    withMagic: on.has('withMagic'),
    withOverTime: on.has('withOverTime'),
    withSummons: on.has('withSummons'),
    withWeather: on.has('withWeather'),
    xTrainingHitStun: on.has('xTrainingHitStun'),
    yAssist: on.has('yAssist'),
    zSuperComboCap: on.has('zSuperComboCap'),
  };
}

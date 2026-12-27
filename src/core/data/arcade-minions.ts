/**
 * Temporary minion tuning and pure helpers (first slice of ideas/done/summon-temporary-minions.md). Data only:
 * no SimState, no event and no system uses it yet, so no hash moves and SIM_VERSION is unchanged. All integers, game ticks and px.
 * The Ember Moth minion itself is TrapKind.moth (arcade-traps.ts: MOTH_* tuning, TRAP_LIFE_TICKS[5]); a minion is a trap kind, not an entity kind.
 */
export const MINION_CAP_PER_TEAM = 2;
export const MINION_LIFE_TICKS = 300;
export const MINION_HP = 40;
export const MINION_DAMAGE = 8;
/** Ticks between a minion's touch strikes on the generic row 1 (no hero uses that row). */
export const MINION_STRIKE_EVERY_TICKS = 50;
/** Magic (energy) cost of a summon. */
export const MINION_SUMMON_COST = 20;
/** Hit points a Cleanse takes off every armed foe minion whose touch reaches the caster (the Mote Swarm row's whole hp). */
export const CLEANSE_MINION_DAMAGE = 10;

/** Tick at which a minion summoned at `nowTick` expires. */
export function minionExpiryTick(nowTick: number): number {
  return nowTick + MINION_LIFE_TICKS;
}

/** True once `nowTick` has reached the expiry tick. */
export function minionExpired(expiryTick: number, nowTick: number): boolean {
  return nowTick >= expiryTick;
}

/** A summon is allowed below the per-team cap and with enough energy. */
export function canSummonMinion(liveCount: number, energy: number): boolean {
  return liveCount < MINION_CAP_PER_TEAM && energy >= MINION_SUMMON_COST;
}

/**
 * Minion foundation (ideas/brainstorm/archon-adept-minion-foundation.md; live since SIM_VERSION 184): a minion is trap-table kind
 * `TrapKind.minion` (6) in the existing seven TrapF ints, whose per-hero row is looked up by owner hero id. `MINIONS_ENABLED` is
 * the default of the trailing `minions` parameter of castTrap, stepTraps, trapCooldownTicks and inTrapRecovery. It is true:
 * the map is `MINION_HERO_ROWS`, which holds only wispera (Mote Swarm). False would make it `NO_MINIONS`, and nothing would plant or step a minion.
 * A minion costs its owner the one-off tithe at cast and nothing after.
 */
export const MINIONS_ENABLED = true;

/**
 * Dark (built 2026-12-27, not measured): the Tidal Wave and the Ember Flutter burst damage foe minions, once per cast or burst
 * (ideas/brainstorm/archon-adept-minion-foundation.md). Off, both pass over a minion as before.
 */
export const MINION_AREA_HITS_ON: boolean = false;

/** One minion row (integers; game ticks and px): lifetime after arming, cast cooldown, live-trap cap per team, HP tithe at cast, step per axis, chase on, hp, touch damage and rhythm, steal on. */
export interface MinionRow {
  readonly life: number;
  readonly cooldown: number;
  readonly cap: number;
  readonly tithe: number;
  readonly stepPx: number;
  readonly chase: number;
  /** Hit points while armed (shots and swings take their damage off it; 0 on the empty row). */
  readonly hp: number;
  /** Hit points per touch strike (0 on the empty row). */
  readonly damage: number;
  /** Ticks between strikes after arming (0 = never strikes). */
  readonly strikeEvery: number;
  /** 1 = the touch moves `damage` hp from the foe to the owner, with no hit and no stun, never taking the foe below 1. */
  readonly steal: number;
}

/** Row 0 is empty (no minion); row 1 is the generic chaser; row 2 is wispera's Mote Swarm. */
export const MINION_ROWS: readonly MinionRow[] = [
  { life: 0, cooldown: 0, cap: 0, tithe: 0, stepPx: 0, chase: 0, hp: 0, damage: 0, strikeEvery: 0, steal: 0 },
  { life: MINION_LIFE_TICKS, cooldown: 600, cap: MINION_CAP_PER_TEAM, tithe: 5, stepPx: 3, chase: 1, hp: MINION_HP, damage: MINION_DAMAGE, strikeEvery: MINION_STRIKE_EVERY_TICKS, steal: 0 },
  { life: 150, cooldown: 650, cap: 1, tithe: 4, stepPx: 8, chase: 1, hp: 10, damage: 1, strikeEvery: 14, steal: 1 },
];

/** Owner hero id -> row index into MINION_ROWS. */
export const MINION_HERO_ROWS: Readonly<Record<string, number>> = Object.freeze({ wispera: 2 });
export const NO_MINIONS: Readonly<Record<string, number>> = Object.freeze({});
/** The default of the `minions` parameter. */
// eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- the shipped flag is a constant
export const MINIONS_DEFAULT: Readonly<Record<string, number>> = MINIONS_ENABLED ? MINION_HERO_ROWS : NO_MINIONS;

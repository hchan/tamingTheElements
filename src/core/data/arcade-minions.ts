/**
 * Temporary minion tuning and pure helpers (first slice of ideas/brainstorm/summon-temporary-minions.md). Data only:
 * no SimState, no event and no system uses it yet, so no hash moves and SIM_VERSION is unchanged. All integers, game ticks and px.
 * The Ember Moth minion itself is TrapKind.moth (arcade-traps.ts: MOTH_* tuning, TRAP_LIFE_TICKS[5]); a minion is a trap kind, not an entity kind.
 */
export const MINION_CAP_PER_TEAM = 2;
export const MINION_LIFE_TICKS = 300;
export const MINION_HP = 40;
export const MINION_DAMAGE = 8;
/** Magic (energy) cost of a summon and the upkeep drain per second (50 ticks) per live minion (Archon II style). */
export const MINION_SUMMON_COST = 20;
export const MINION_UPKEEP_PER_SECOND = 2;
export const MINION_UPKEEP_INTERVAL_TICKS = 50;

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

/** Energy drained by `liveCount` minions on tick `nowTick` (only on upkeep interval boundaries). */
export function minionUpkeepAt(liveCount: number, nowTick: number): number {
  if (nowTick <= 0 || nowTick % MINION_UPKEEP_INTERVAL_TICKS !== 0) return 0;
  return liveCount * MINION_UPKEEP_PER_SECOND;
}

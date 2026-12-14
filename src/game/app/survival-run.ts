/** Survival run model. Pure: integer math only, no Date, no Math.random. Not wired to any menu yet. */

/** Rounds per difficulty level. */
export const SURVIVAL_ROUNDS_PER_LEVEL = 5;
/** Highest level; later rounds stay on it. */
export const SURVIVAL_MAX_LEVEL = 10;
/** Start life bounds in per-mille of max life. */
export const SURVIVAL_LIFE_MIN_PM = 1;
export const SURVIVAL_LIFE_MAX_PM = 1000;

/** mulberry32 step: returns the next state and a 32-bit unsigned value. */
function next(state: number): { state: number; value: number } {
  const s = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return { state: s, value: (t ^ (t >>> 14)) >>> 0 };
}

/**
 * Foe ids for rounds 1..`rounds`, drawn from `pool` with a fixed seed. A foe is never the
 * player's own pick (no mirror) and never the same as the previous round's foe (no repeat).
 * Throws when fewer than 2 foes besides the player exist, since a repeat-free run needs a choice.
 */
export function survivalFoes(seed: number, pool: readonly number[], playerId: number, rounds: number): number[] {
  const candidates = [...new Set(pool)].filter((id) => id !== playerId).sort((a, b) => a - b);
  if (candidates.length < 2) throw new Error('survivalFoes: need at least 2 foes besides the player');
  const out: number[] = [];
  let state = seed | 0;
  for (let i = 0; i < Math.max(0, Math.floor(rounds)); i++) {
    const prev = out[i - 1];
    const options = candidates.filter((id) => id !== prev);
    const r = next(state);
    state = r.state;
    out.push(options[r.value % options.length] as number);
  }
  return out;
}

/** Difficulty level for a 1-based round: 1 for rounds 1-5, 2 for 6-10, capped at the max level. */
export function survivalLevel(round: number): number {
  const r = Math.max(1, Math.floor(round));
  return Math.min(SURVIVAL_MAX_LEVEL, 1 + Math.floor((r - 1) / SURVIVAL_ROUNDS_PER_LEVEL));
}

/** Start life in per-mille carried into the next round: hp/maxHp, clamped to 1..1000; 1000 when maxHp is 0 or less. */
export function survivalCarryLifePm(hp: number, maxHp: number): number {
  if (!(maxHp > 0)) return SURVIVAL_LIFE_MAX_PM;
  const pm = Math.floor((Math.max(0, hp) * SURVIVAL_LIFE_MAX_PM) / maxHp);
  return Math.min(SURVIVAL_LIFE_MAX_PM, Math.max(SURVIVAL_LIFE_MIN_PM, pm));
}

/** Shareable one-line result text for a run that ended after `wins` won rounds. */
export function survivalShareLine(wins: number): string {
  const n = Math.max(0, Math.floor(wins));
  return `Survival: ${String(n)} ${n === 1 ? 'win' : 'wins'}`;
}

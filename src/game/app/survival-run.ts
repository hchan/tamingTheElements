/** Survival run model. Pure: integer math only, no Date, no Math.random. Used by the Arcade survival mode. */

/** Rounds per difficulty level. */
const SURVIVAL_ROUNDS_PER_LEVEL = 5;
/** Highest level; later rounds stay on it. */
export const SURVIVAL_MAX_LEVEL = 10;
/** Start life bounds in per-mille of max life. */
const SURVIVAL_LIFE_MIN_PM = 1;
const SURVIVAL_LIFE_MAX_PM = 1000;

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

/**
 * A line-up a run can go round again: when it ends on the foe it starts with, the last entry is dropped, so no foe is met
 * twice running as the run wraps. Neighbours in a line-up differ, so the entry left last is another foe.
 */
export const loopingFoes = (foes: number[]): number[] => (foes.length > 1 && foes[foes.length - 1] === foes[0] ? foes.slice(0, -1) : foes);

/** Difficulty level for a 1-based round: 1 for rounds 1-5, 2 for 6-10, capped at the max level. */
export function survivalLevel(round: number): number {
  const r = Math.max(1, Math.floor(round));
  return Math.min(SURVIVAL_MAX_LEVEL, 1 + Math.floor((r - 1) / SURVIVAL_ROUNDS_PER_LEVEL));
}

/** Clamp a life per-mille to SURVIVAL_LIFE_MIN_PM..SURVIVAL_LIFE_MAX_PM; a non-finite value becomes the full SURVIVAL_LIFE_MAX_PM. */
function clampLifePm(pm: number): number {
  if (!Number.isFinite(pm)) return SURVIVAL_LIFE_MAX_PM;
  return Math.min(SURVIVAL_LIFE_MAX_PM, Math.max(SURVIVAL_LIFE_MIN_PM, Math.floor(pm)));
}

/** Start life in per-mille carried into the next round: hp/maxHp, clamped to 1..1000; 1000 when maxHp is 0 or less. */
export function survivalCarryLifePm(hp: number, maxHp: number): number {
  if (!(maxHp > 0)) return SURVIVAL_LIFE_MAX_PM;
  return clampLifePm(Math.floor((Math.max(0, hp) * SURVIVAL_LIFE_MAX_PM) / maxHp));
}

/** Shareable one-line result text for a run that ended after `wins` won rounds. */
export function survivalShareLine(wins: number): string {
  const n = Math.max(0, Math.floor(wins));
  return `Survival: ${String(n)} ${n === 1 ? 'win' : 'wins'}`;
}

/** Note beside the share line: "New best!" above the previous best, "Best: N wins" otherwise; none while there is no best (0 wins and no earlier streak). */
export function survivalBestNote(wins: number, prevBest: number): string | undefined {
  const w = Math.max(0, Math.floor(wins));
  const p = Math.max(0, Math.floor(prevBest));
  if (w > p) return 'New best!';
  return p > 0 ? `Best: ${String(p)} ${p === 1 ? 'win' : 'wins'}` : undefined;
}

/** AI level names, as the ArcadePick levels. */
export type SurvivalAiLevel = 'easy' | 'normal' | 'hard';

/** AI level for a 1-based round: survivalLevel 1-3 is easy (rounds 1-15), 4-7 normal (16-35), 8-10 hard (36+). */
export function survivalAiLevel(round: number): SurvivalAiLevel {
  const level = survivalLevel(round);
  if (level <= 3) return 'easy';
  if (level <= 7) return 'normal';
  return 'hard';
}

/** Run progress: the round about to be played, rounds won so far, and whether the run has ended. */
export interface SurvivalRun {
  round: number;
  wins: number;
  over: boolean;
  /** The winner's life carried into the round about to be played, in permille of max life (1..1000); absent = full. */
  lifePm?: number;
}

/**
 * Next run state: a win adds 1 to round and wins and carries `lifePm` (clamped 1..1000) into the next round; a loss ends the run
 * and keeps the wins. An ended run never changes.
 */
export function survivalAdvance(run: SurvivalRun, won: boolean, lifePm?: number): SurvivalRun {
  if (run.over) return { ...run };
  if (won) {
    const carry = lifePm === undefined ? {} : { lifePm: clampLifePm(lifePm) };
    return { round: run.round + 1, wins: run.wins + 1, over: false, ...carry };
  }
  return { round: run.round, wins: run.wins, over: true };
}

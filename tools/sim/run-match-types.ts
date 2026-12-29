// Shared constants, option/result types and tiny helpers of the headless match runner (split from run-match.ts; pure move).
import type { Agent } from '../../src/core/agents/agent';
import { CHARACTERS, LEGACY_RACES } from '../../src/core/data/characters';
import { isReleased } from '../../src/core/data/release';
import { ELEMENTS, type Element } from '../../src/core/data/elements';
import { fnv1a, splitmix32 } from '../../src/core/rng/seed';
import type { createMatch } from '../../src/core/sim/match';
import type { FunMetrics } from './fun-metrics';

/** The 12 playable races (the dummy target and the Eternal Void boss are excluded). */
/** The roster the tournament and the partner offsets run over by default: the legacy 12 (`--roster legacy`), so Classic numbers never move. */
export const RACES: readonly string[] = LEGACY_RACES.map((id) => id as string);
/** The legacy 12 plus the released roster24 heroes (`--roster released`); every roster-24 hero is released (RELEASED_ROSTER24), so it equals FULL_RACES. */
export const RELEASED_RACES: readonly string[] = [...RACES, ...CHARACTERS.filter((c) => c.element !== 'void' && isReleased(c.id)).map((c) => c.id)];
/** Every non-void hero of the full roster (`--roster full`); equal to RACES until the roster grows. */
export const FULL_RACES: readonly string[] = CHARACTERS.filter((c) => c.element !== 'void').map((c) => c.id);
/** Elements of the 12 races, in the order of the matrix rows and columns. */
export const MATRIX_ELEMENTS: readonly Element[] = ELEMENTS.filter((e) => e !== 'void');

export type AgentKind = 'scripted' | 'random' | 'idle';
export type EndReason = 'ko' | 'timeout' | 'stalemate';
export type Ruleset = 'classic' | 'arcade';

/** Damage the projectile events cannot attribute (melee hits, damage over time): approximate, from per-tick HP drops. */
export const UNATTRIBUTED = 'melee-or-status';
/** Damage source name of Arcade super hits (`hitConfirmed.ability === SUPER_DEF`, outside ABILITY_DEFS). */
export const SUPER_SOURCE = 'super';
/** Damage source name of Arcade charge arrival hits (`ability === CHARGE_DEF`). */
export const CHARGE_SOURCE = 'charge';
/** Damage source names of Arcade trap hits (`ability === TRAP_BOMB_DEF` / `TRAP_SPIKE_DEF`, outside ABILITY_DEFS). */
export const TRAP_BOMB_SOURCE = 'trap-bomb';
export const TRAP_SPIKE_SOURCE = 'trap-spike';
export const TRAP_MAW_SOURCE = 'trap-maw';
export const TRAP_TUSK_SOURCE = 'trap-tusks';

export const DEFAULT_MAX_TICKS = 9000; // 3 minutes
/**
 * Arcade's tooling cap: a best of 3 always ends by itself (each round has a 4500-game-tick timer), but three long rounds
 * plus their intros, KO phases and hit-stop freezes outlast 9000 ticks, so Arcade matches get 6 minutes.
 */
export const ARCADE_MAX_TICKS = 18000;
export const DEFAULT_STALEMATE_TICKS = 1500; // 30 s without any HP change

/** Smallest XP that gives `level` (inverse of levelFromXp). */
export function xpForLevel(level: number): number {
  if (level < 5) return level;
  if (level < 10) return 5 + (level - 5) * 3;
  if (level < 15) return 20 + (level - 10) * 6;
  return 50 + (level - 15) * 10;
}

/** Deterministic per-match seed from the base seed and the match index. */
export function matchSeed(base: number, index: number): number {
  return splitmix32(fnv1a(`${String(base)}:${String(index)}`))();
}
/** Partner offsets into a roster of `n` heroes for a team of `teamSize`: n/2, or n/3 and 2n/3, rounded down (identical to the exact split at 12 and 24, and never 0 or n for n >= 3, so no hero partners itself). */
export function partnerOffsets(n: number, teamSize: number): number[] {
  return teamSize === 3 ? [Math.floor(n / 3), Math.floor((2 * n) / 3)] : teamSize === 2 ? [Math.floor(n / 2)] : [];
}

/** The heroes on the side `race` leads in a roster `list`: itself, then its partners further on. */
export function lineUpOf(list: readonly string[], race: string, teamSize: number): string[] {
  return [race, ...partnerOffsets(list.length, teamSize).map((k) => list[(list.indexOf(race) + k) % list.length] ?? race)];
}

export interface MatchOptions {
  readonly raceA: string;
  readonly raceB: string;
  readonly agentA: AgentKind;
  readonly agentB: AgentKind;
  readonly seed: number;
  readonly level: number;
  readonly difficulty: number;
  /** Side A plays team 0 (the player side) when true, team 1 otherwise. */
  readonly aIsTeam0: boolean;
  readonly maxTicks?: number;
  readonly stalemateTicks?: number;
  /** Default 'classic' (bit-identical to before the option existed). */
  readonly ruleset?: Ruleset;
  /** Heroes per side: 1, 2 or 3 (the lead plus partners further on in RACES). The scripted agent only plays the lead's kit. */
  readonly teamSize?: 1 | 2 | 3;
  /** Explicit roster of side B (boss probe, `tools/sim/boss-probe.ts`): replaces B's `teamSize` partners; side A is unchanged. */
  readonly rosterB?: readonly string[];
  /** Explicit roster of side A (random-partner harness, `tools/sim/snag-trap-teams.mts partners`): replaces A's `teamSize` partners. */
  readonly rosterA?: readonly string[];
  /**
   * AI level 1..5 (default 3, Normal): the Arcade AI knobs (FUN-DESIGN 2.11, `arcadeLevel`). Classic ignores it.
   */
  readonly aiLevel?: number;
  /** Which side plays the frozen pre-smarter Arcade AI (tools/sim/arcade-ai-v1), for `ai:duel`; default neither. */
  readonly frozenV1?: 'a' | 'b';
  /** Mask the Trap command bit from both agents (`--no-traps`); only Arcade reads that bit as a trap. */
  readonly noTraps?: boolean;
  /** Arcade only (`--cc`): play with the withCrowdControl flag on (default off, so every baseline is unchanged). */
  readonly cc?: boolean;
  /** Roster the 2v2/3v3 partner offsets run over (default RACES, the legacy 12). */
  readonly races?: readonly string[];
  /** Called after every step with the world, the two agents (team 0 then team 1) and the tick just run (tools/sim/stalemate-probe.ts traces with it). */
  readonly onTick?: (world: ReturnType<typeof createMatch>, agents: readonly [Agent, Agent], tick: number) => void;
}

export interface MatchResult {
  readonly seed: number;
  readonly aIsTeam0: boolean;
  readonly winner: 'a' | 'b' | 'draw';
  readonly endReason: EndReason;
  readonly ticks: number;
  /** Damage dealt per ability id (both sides pooled), plus the approximate UNATTRIBUTED bucket. */
  readonly damageByAbility: Readonly<Record<string, number>>;
  readonly damageBySide: { readonly a: number; readonly b: number };
  /** Fun metrics of the match; Arcade only. */
  readonly fun?: FunMetrics;
}

export const r3 = (n: number): number => Math.round(n * 1000) / 1000;

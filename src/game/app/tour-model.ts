import { BEATS, CHARACTERS, seedSfc32, type CharacterId, type Element, type Sfc32 } from '@core/index';
import { ARCADE_AI_LEVELS, ARCADE_RACES, type ArcadeAiLevel } from './arcade-pick';
import { bonusStageDue } from './bonus-stage-model';

/**
 * World Tour model (FUN-DESIGN 2.18, WP-tour-model): the deterministic ladder and the run state, pure (no Phaser, no DOM). The
 * same hero team and seed always give the same nine stages (the `tour` sfc32 stream of the seed); the run state is immutable and
 * round-trips through JSON for a later localStorage resume.
 */

export const TOUR_STAGES = 9;
export const TOUR_CONTINUES = 3;
export const TOUR_TEAM_SIZE = 3;

/**
 * Three Easy stages, five Normal, Hard for the Void. Picked from bot fights (`tools/sim/tour-real-fights.ts`, idea
 * tour-real-fights-check-1224): with Normal at stage 2 the beginner and Easy bots won none of 96 fights there.
 */
const LEVELS: readonly ArcadeAiLevel[] = ['easy', 'easy', 'easy', 'normal', 'normal', 'normal', 'normal', 'normal', 'hard'];
/** The first Normal stage gives the player the Versus "You up": without it the beginner bot won none of its fights there. */
const YOU_UP_STAGE = 3;
const PLAYABLE_ELEMENTS: readonly Element[] = ['fire', 'earth', 'water', 'air'];
const VOID = 'eternal-void' as CharacterId;

export interface TourStage {
  /** 0-based; the screen shows index + 1 of 9. */
  readonly index: number;
  /** The location, which is also the backdrop and the terrain element (2.15). */
  readonly location: Element;
  readonly terrain: Element;
  /** Opponent team, the lead first; the Void boss is alone. */
  readonly opponents: readonly CharacterId[];
  readonly aiLevel: ArcadeAiLevel;
  /** The player's side gets the Versus "You up" handicap; the stage card says so. */
  readonly youUp: boolean;
  /** A Continue has made this try easier than the first (`easedStage`); the stage card says so. */
  readonly eased?: true;
}

const elementOf = (id: CharacterId): Element => CHARACTERS.find((c) => c.id === id)?.element ?? 'void';

function shuffle<T>(rng: Sfc32, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

/** The element that beats the hero lead's (fire if the lead has none), whose lead is the 8th team's. */
function rivalElement(lead: CharacterId): Element {
  const own = elementOf(lead);
  return PLAYABLE_ELEMENTS.find((e) => BEATS[e] === own) ?? 'fire';
}

/** Builds the 9 stages for a hero team (3 heroes, lead first) and a seed. */
export function buildTour(
  hero: readonly CharacterId[],
  seed: number,
  roster: readonly CharacterId[] = ARCADE_RACES,
): readonly TourStage[] {
  if (hero.length !== TOUR_TEAM_SIZE) throw new RangeError('a tour team has 3 heroes');
  const rng = seedSfc32(seed >>> 0, 'tour');
  const rival = rivalElement(hero[0] as CharacterId);
  const locations = [...shuffle(rng, PLAYABLE_ELEMENTS), ...[0, 1, 2].map(() => rng.pick(PLAYABLE_ELEMENTS)), rival];
  const seen = new Set<string>();
  const stages = locations.map((location, index): TourStage => {
    const leads = roster.filter((r) => elementOf(r) === location);
    let opponents: CharacterId[] = [];
    for (let tries = 0; tries < 50; tries++) {
      const lead = rng.pick(leads);
      const others = shuffle(
        rng,
        roster.filter((r) => r !== lead),
      ).slice(0, TOUR_TEAM_SIZE - 1);
      opponents = [lead, ...others];
      if (!seen.has(opponents.join())) break;
    }
    seen.add(opponents.join());
    return { index, location, terrain: location, opponents, aiLevel: LEVELS[index] as ArcadeAiLevel, youUp: index === YOU_UP_STAGE };
  });
  stages.push({ index: 8, location: 'void', terrain: 'void', opponents: [VOID], aiLevel: LEVELS[8] as ArcadeAiLevel, youUp: false });
  return stages;
}

/**
 * The stage as it is replayed after `retries` continues spent on it: "You up", and the opponent one AI level lower for each
 * (never below Easy). The first try is as the ladder has it. From bot fights (idea tour-retry-easier-1227): "You up" alone left
 * the beginner and Easy bots at almost no wins against Normal, so the first retry has to lower the level too.
 */
export function easedStage(stage: TourStage, retries: number): TourStage {
  if (retries <= 0) return stage;
  const aiLevel = ARCADE_AI_LEVELS[Math.max(0, ARCADE_AI_LEVELS.indexOf(stage.aiLevel) - retries)] as ArcadeAiLevel;
  return aiLevel === stage.aiLevel && stage.youUp ? stage : { ...stage, aiLevel, youUp: true, eased: true };
}

export type TourStatus = 'playing' | 'lost' | 'over' | 'won';
const STATUSES: readonly TourStatus[] = ['playing', 'lost', 'over', 'won'];

export interface TourRun {
  readonly seed: number;
  readonly hero: readonly CharacterId[];
  /** Opponent pool pinned at run start, so a roster release does not re-roll a saved ladder; absent in v1 saves (current roster). */
  readonly roster?: readonly CharacterId[];
  /** 0-based stage to fight next (stays 8 once the Void is beaten). */
  readonly stage: number;
  readonly continues: number;
  /** Continues spent on the current stage (absent in older saves and on a first try): what eases the retry. */
  readonly retries?: number;
  /** `lost` awaits Continue or Game Over; `over` and `won` are final. */
  readonly status: TourStatus;
  /** The last win earned a Bonus Stage that has not ended yet (absent in older saves): it is played before the next fight, or from the ending. */
  readonly bonusOwed?: true;
  /** The lost fight was a draw, which counts as a loss: the card says so. */
  readonly drawn?: true;
  /** Cheats were used in one of its fights (absent in older saves): nothing it wins goes to the real records. */
  readonly cheated?: true;
}

export const startRun = (hero: readonly CharacterId[], seed: number): TourRun => ({
  seed: seed >>> 0,
  hero: [...hero],
  roster: [...ARCADE_RACES],
  stage: 0,
  continues: TOUR_CONTINUES,
  status: 'playing',
});

/** The fight's result: a win moves to the next stage (or wins the tour after the Void), a loss waits for Continue or Game Over. */
export function advance(run: TourRun, win: boolean, drawn = false): TourRun {
  if (run.status !== 'playing') return run;
  if (!win) return { ...run, status: 'lost', ...(drawn ? { drawn } : {}) };
  return run.stage >= TOUR_STAGES - 1 ? { ...run, status: 'won' } : { ...run, stage: run.stage + 1, retries: 0 };
}

/** The run after a fight, noting that cheats were used in it. */
export const markCheated = (run: TourRun, used: boolean): TourRun => (used ? { ...run, cheated: true } : run);

/** A won fight: `advance`, noting a Bonus Stage owed. The ninth win has no next fight, so the ending holds that one. */
export function winFight(run: TourRun): TourRun {
  const next = advance(run, true);
  if (next === run) return run;
  return bonusStageDue(next.status === 'won' ? TOUR_STAGES : next.stage) ? { ...next, bonusOwed: true } : next;
}

/** The run once its Bonus Stage has ended. */
export function bonusPlayed(run: TourRun): TourRun {
  const { bonusOwed, ...rest } = run;
  return bonusOwed ? rest : run;
}

/** Replays the lost fight, spending one continue; unchanged when not lost or none are left. */
export function useContinue(run: TourRun): TourRun {
  if (run.status !== 'lost' || run.continues <= 0) return run;
  const { drawn, ...rest } = run;
  return { ...(drawn ? rest : run), continues: run.continues - 1, retries: (run.retries ?? 0) + 1, status: 'playing' };
}

/** Ends the run after a loss. */
export const gameOver = (run: TourRun): TourRun => (run.status === 'lost' ? { ...run, status: 'over' } : run);

export const serializeRun = (run: TourRun): string => JSON.stringify({ v: 2, ...run });

const isInt = (n: unknown, min: number, max: number): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max;

/** Parses a saved run; undefined for anything malformed (bad JSON, wrong shape, unknown or repeated heroes, out of range). */
export function parseRun(raw: string | null | undefined): TourRun | undefined {
  let o: unknown;
  try {
    o = JSON.parse(raw ?? '');
  } catch {
    return undefined;
  }
  if (typeof o !== 'object' || o === null) return undefined;
  const r = o as Record<string, unknown>;
  const hero = r.hero;
  if ((r.v !== 1 && r.v !== 2) || !isInt(r.seed, 0, 0xffffffff) || !isInt(r.stage, 0, TOUR_STAGES - 1) || !isInt(r.continues, 0, TOUR_CONTINUES)) {
    return undefined;
  }
  if (!Array.isArray(hero) || hero.length !== TOUR_TEAM_SIZE || new Set(hero).size !== TOUR_TEAM_SIZE) return undefined;
  if (!hero.every((h) => ARCADE_RACES.some((id) => id === h))) return undefined;
  const status = STATUSES.find((s) => s === r.status);
  if (status === undefined) return undefined;
  const retries = r.retries;
  if (retries !== undefined && !isInt(retries, 0, TOUR_CONTINUES - r.continues)) return undefined;
  const owed = r.bonusOwed === true && (status === 'won' ? r.stage === TOUR_STAGES - 1 : status === 'playing' && bonusStageDue(r.stage));
  const base = {
    seed: r.seed,
    hero: hero as CharacterId[],
    stage: r.stage,
    continues: r.continues,
    status,
    ...(retries === undefined ? {} : { retries }),
    ...(owed ? { bonusOwed: true as const } : {}),
    ...(r.drawn === true && status === 'lost' ? { drawn: true as const } : {}),
    ...(r.cheated === true ? { cheated: true as const } : {}),
  };
  const roster = r.roster;
  // A version 1 run has no roster, and saving it again writes version 2 still without one.
  if (r.v === 1 || roster === undefined) return base;
  const known = (id: unknown): boolean => ARCADE_RACES.some((h) => h === id);
  if (!Array.isArray(roster) || roster.length < TOUR_TEAM_SIZE || new Set(roster).size !== roster.length || !roster.every(known)) {
    return undefined;
  }
  if (!PLAYABLE_ELEMENTS.every((e) => roster.some((id) => elementOf(id as CharacterId) === e))) return undefined;
  return { ...base, roster: roster as CharacterId[] };
}

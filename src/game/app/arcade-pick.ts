import { ffSet } from '../platform/ff-list';
import { CHARACTERS, isLegacyCharacter, isReleased, type CharacterId } from '@core/index';

/**
 * Arcade Versus picks (FUN-DESIGN WP 11 and WP 20), the part the picker needs at once (in the `arcade-versus` chunk): the
 * races, AI levels, team sizes and the form-to-pick parser. The match builder (`arcade-setup.ts`) is its own lazy chunk,
 * loaded with the battle.
 */

/** A hero is released when it is one of the legacy 14 or in `RELEASED_ROSTER24` (src/core/data/release.ts); the other appended heroes stay hidden until released one by one (roster-24 plan). */
export const isReleasedHero = (id: CharacterId): boolean => isLegacyCharacter(id) || isReleased(id);

/** Dev and test builds only: `?ff=roster24` shows the unreleased heroes in the pickers (production never reads the URL). */
export const roster24On = (search: string): boolean =>
  (import.meta.env.DEV || import.meta.env.MODE === 'test') && ffSet(search).has('roster24');

/** The races offered by the pickers for a URL query: the released heroes (the void characters are story-only), plus the unreleased ones behind `?ff=roster24`. */
export const arcadeRacesFor = (search: string): readonly CharacterId[] =>
  CHARACTERS.filter((c) => c.element !== 'void' && (isReleasedHero(c.id) || roster24On(search))).map((c) => c.id);

/** The released playable races (the two void characters are story-only). */
export const ARCADE_RACES: readonly CharacterId[] = arcadeRacesFor('');

/** The races in play for this page: `ARCADE_RACES`, plus the unreleased ones behind `?ff=roster24` (dev and test builds). Read per call, never cached. */
const activeRaces = (): readonly CharacterId[] => {
  const search = (globalThis as { location?: { search?: string } }).location?.search;
  return search === undefined ? ARCADE_RACES : arcadeRacesFor(search);
};

/**
 * AI levels offered (FUN-DESIGN 2.11, WP-arcade-ai-personalities): the index is the core AI level (`ARCADE_AI_KNOBS`
 * row: Easy never supers, combo caps 1, 3 and 5, slower or faster reactions, parries and dodges).
 */
export const ARCADE_AI_LEVELS = ['easy', 'normal', 'hard'] as const;
export type ArcadeAiLevel = (typeof ARCADE_AI_LEVELS)[number];

/**
 * Versus handicap (Archon II, idea archon-handicap-and-concede): `even` is no handicap; `player-up` gives Player 1 extra life,
 * damage and heal, `enemy-up` gives them to the other side. Mapped to the sim's `setup.difficulty` in `arcadeSetup`.
 */
const ARCADE_HANDICAPS = ['even', 'player-up', 'enemy-up'] as const;
export type ArcadeHandicap = (typeof ARCADE_HANDICAPS)[number];

/**
 * The sim divides Player 1's life, damage and heal by `difficulty` (`combatantStats`): 1 is even, 0.8 gives Player 1 +25 %,
 * 1.25 gives the other side +25 % (Player 1 at 80 %).
 */
export const HANDICAP_DIFFICULTY: Readonly<Record<ArcadeHandicap, number>> = { even: 1, 'player-up': 0.8, 'enemy-up': 1.25 };

/** An assist variant index: 0 alpha, 1 beta, 2 gamma. */
export type AssistVariant = 0 | 1 | 2;

export interface ArcadePick {
  readonly player: CharacterId;
  readonly enemy: CharacterId;
  readonly level: ArcadeAiLevel;
  /**
   * 2v2 tag team (FUN-DESIGN 2.6, WP-arcade-tag-view): the player's second race, never the same as `player`; absent in
   * 1v1. The AI's second race is drawn from the match seed (`enemyPartner` in `arcade-setup.ts`).
   */
  readonly partner?: CharacterId;
  /**
   * 3v3 tag team (WP-arcade-3v3): the player's third race, with `partner` set, never the same as `player` or `partner`;
   * the AI's third race also comes from the seed (`enemyPartners`).
   */
  readonly partner2?: CharacterId;
  /**
   * Local two-player: a second human (Player 2, `enemy` is their race) instead of the AI; `level` is unused. A duel between two
   * teams (WP-pvp-3heroes): `partner`/`partner2` are Player 1's bench, `enemyBench` Player 2's (same size, 0 to 2 heroes).
   */
  readonly local?: true;
  /** Player 2's bench in local two-player (no seed draw); absent against the AI, whose bench `enemyPartners` draws. */
  readonly enemyBench?: readonly CharacterId[];
  /** The arena the player picked in Versus; absent = random (the match seed decides, as before). */
  readonly stage?: StageChoice;
  /** Versus handicap; absent = `even`. */
  readonly handicap?: ArcadeHandicap;
  /** Assist variants the player picked, in team order (lead, partner, partner2); absent = alpha. Read only while `ASSIST_ENABLED` is on (`arcadeSetup`). */
  readonly assist?: readonly AssistVariant[];
  /** Survival only: the player lead's start life in permille of max life (1..1000); absent = full. */
  readonly lifePm?: number;
}

/** The arena elements Versus can pick (the sim draws the stage from the match seed, so a pick only steers the seed). */
export const STAGE_CHOICES = ['fire', 'water', 'earth', 'air'] as const;
type StageChoice = (typeof STAGE_CHOICES)[number];

/** Form values as the picker sends them; `size` is '2' or '3' for a 2v2 or 3v3 tag team (anything else is 1v1). */
interface PickForm {
  readonly player: string;
  readonly enemy: string;
  readonly level: string;
  readonly size?: string;
  readonly partner?: string;
  readonly partner2?: string;
  /** Player 2's second and third hero in local two-player. */
  readonly enemyPartner?: string;
  readonly enemyPartner2?: string;
  /** 'local' for two players on this computer (anything else is the AI). */
  readonly mode?: string;
  /** A stage element, or '' / absent for a random one. */
  readonly stage?: string;
  /** A handicap, or '' / absent for none. */
  readonly handicap?: string;
  /** Assist variants for the lead, partner and partner2 ('0' to '2'); the picker chip sends these once assists are on. */
  readonly assistLead?: string;
  readonly assistPartner?: string;
  readonly assistPartner2?: string;
}

const variantOf = (raw: string | undefined): AssistVariant | undefined => (raw === '1' ? 1 : raw === '2' ? 2 : raw === '0' ? 0 : undefined);

/**
 * Console warnings for `?hero=` / `?foe=` values that are not playable races (a story-only void character or a typo): the picker
 * falls back to the default race, which is silent otherwise. Empty when both are fine or absent. In dev and test builds
 * (`devVoidFoe`) `?foe=eternal-void` is allowed, to QA the Tour's last boss arena.
 */
/** The Tour's last boss, story-only; dev and test builds may pick it as `?foe=`. */
export const VOID_BOSS = 'eternal-void' as CharacterId;

export function flagFallbackWarnings(hero: string | null, foe: string | null, devVoidFoe = false): string[] {
  const out: string[] = [];
  for (const [flag, raw, fallback] of [['hero', hero, DEFAULT_PICK.player], ['foe', foe, DEFAULT_PICK.enemy]] as const) {
    if (raw !== null && !activeRaces().some((r) => r === raw) && !(devVoidFoe && flag === 'foe' && raw === VOID_BOSS)) {
      out.push(`?${flag}=${raw} is not a playable race (story-only or unknown), using ${fallback} instead`);
    }
  }
  return out;
}

const race = (raw: string | undefined, fallback: CharacterId): CharacterId => activeRaces().find((r) => r === raw) ?? fallback;

/** Default: the owner playtest's Sindarosa (FUN-DESIGN section 7) against Rokcore (a fair first match: similar life, Sindarosa wins 42% of 64 scripted Arcade seeds; against Fiara it was 22%), AI Normal, 1v1. */
export const DEFAULT_PICK: ArcadePick = { player: 'sindarosa' as CharacterId, enemy: 'rokcore' as CharacterId, level: 'normal' };

const PAX = 'pax' as CharacterId;

const CUROMO = 'curomo' as CharacterId;

/** The 2v2 partner: the raw race when known and not the lead's, else Pax (earth), else the first other race. */
export const partnerFor = (player: CharacterId, raw?: string): CharacterId =>
  [race(raw, PAX), PAX, ...ARCADE_RACES].find((r) => r !== player) ?? PAX;

/** The 3v3 third race: the raw race when known and not already on the team, else Curomo (water), else the first free race. */
export const partner2For = (player: CharacterId, partner: CharacterId, raw?: string): CharacterId =>
  [race(raw, CUROMO), CUROMO, ...ARCADE_RACES].find((r) => r !== player && r !== partner) ?? CUROMO;

/** The tag team part of a pick for the form's size: none (1v1), `partner` (2v2) or both partners (3v3). */
function team(player: CharacterId, raw: PickForm): Pick<ArcadePick, 'partner' | 'partner2'> {
  if (raw.size !== '2' && raw.size !== '3') return {};
  const partner = partnerFor(player, raw.partner);
  return raw.size === '3' ? { partner, partner2: partner2For(player, partner, raw.partner2) } : { partner };
}

/** Player 2's bench in local two-player: the same size as Player 1's, each hero distinct within the team (mirrors across teams are fine). */
function bench(enemy: CharacterId, raw: PickForm): CharacterId[] {
  if (raw.size !== '2' && raw.size !== '3') return [];
  const second = partnerFor(enemy, raw.enemyPartner);
  return raw.size === '3' ? [second, partner2For(enemy, second, raw.enemyPartner2)] : [second];
}

/**
 * False when a hero the form sent is blank (the player emptied that slot in the picker): `parsePick` would quietly fill it with a
 * default, so the caller checks this first and does not start. Fields the form left out (a disabled slot) are not required.
 */
export const isCompletePick = (raw: PickForm): boolean =>
  [raw.player, raw.enemy, raw.partner, raw.partner2, raw.enemyPartner, raw.enemyPartner2].every((h) => h !== '');

/** Form values to a pick; anything unknown falls back to the default, and no race is on a tag team twice. */
export function parsePick(raw: PickForm): ArcadePick {
  const player = race(raw.player, DEFAULT_PICK.player);
  const enemy = race(raw.enemy, DEFAULT_PICK.enemy);
  const stage = STAGE_CHOICES.find((x) => x === raw.stage);
  const handicap = ARCADE_HANDICAPS.find((x) => x === raw.handicap);
  const picked = [raw.assistLead, raw.assistPartner, raw.assistPartner2].map(variantOf);
  const assist = picked.some((v) => v !== undefined && v !== 0) ? picked.map((v) => v ?? 0) : undefined;
  return {
    player,
    enemy,
    ...(assist ? { assist: assist.slice(0, raw.size === '3' ? 3 : raw.size === '2' ? 2 : 1) } : {}),
    ...(stage ? { stage } : {}),
    ...(handicap && handicap !== 'even' ? { handicap } : {}),
    level: ARCADE_AI_LEVELS.find((l) => l === raw.level) ?? DEFAULT_PICK.level,
    ...(raw.mode === 'local' ? { local: true as const, ...team(player, raw), enemyBench: bench(enemy, raw) } : team(player, raw)),
  };
}

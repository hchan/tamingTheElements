import { CHARACTER_TEXT, DEFAULT_SIM_FLAGS, SIM_VERSION, createMatch, getCharacter, type CharacterId } from '@core/index';

interface MatchStats {
  readonly life: number;
  readonly speed: number;
}
const statsCache = new Map<string, MatchStats>();

/**
 * What `id` starts an Arcade match with on a team of `size` (1 to 3): the sim's own max HP and walk speed, read from a tick-0
 * world built like `arcadeSetup` (Arcade on, 0 XP), so the picker can never drift from the fight. It depends only on the hero,
 * the roster length (the team is `size` copies of the hero) and `difficulty`, which the sim applies to Player 1's side only (a
 * Versus handicap; 1 for the other side); cached per (hero, size, difficulty).
 */
function matchStats(id: CharacterId, size: number, difficulty: number): MatchStats {
  const n = Math.min(3, Math.max(1, size));
  const key = `${id}:${String(n)}:${String(difficulty)}`;
  const hit = statsCache.get(key);
  if (hit !== undefined) return hit;
  const hero = { character: id, xp: 0 };
  const w = createMatch({
    simVersion: SIM_VERSION,
    seed: 1,
    flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
    chapter: 1,
    difficulty,
    p1: Array.from({ length: n }, () => hero),
    p2: [hero],
  });
  const def = getCharacter(id);
  const stats = { life: w.state.maxHp[0] ?? def.maxHealth, speed: w.state.speed[0] ?? def.speed };
  statsCache.set(key, stats);
  return stats;
}

/** The life `id` starts a match with (see `matchStats`). */
export function heroLife(id: CharacterId, size: number, difficulty = 1): number {
  return matchStats(id, size, difficulty).life;
}

/** The speed `id` walks at in a match, to one decimal as the hero panel shows it: giants are slower, small heroes faster. */
export function heroSpeed(id: CharacterId): number {
  return Math.round(matchStats(id, 1, 1).speed * 10) / 10;
}

/** "Sindarosa (fire)": the element word, so the choice never depends on colour or art. */
export function raceLabel(id: CharacterId): string {
  return `${CHARACTER_TEXT.get(id)?.name ?? id} (${getCharacter(id).element})`;
}

/** Visible name of a hero ("Sindarosa"). */
export const shortName = (id: string): string => CHARACTER_TEXT.get(id as CharacterId)?.name ?? id;

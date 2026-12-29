/** Cosmetic titles earned from the saved chapter (cleared chapters = chapter - 1). Never affects play. */
const TITLES: readonly string[] = [
  'Wanderer', // chapter 1: nothing cleared yet
  'Spark Tamer', // 1 cleared
  'Tide Caller', // 2
  'Gale Rider', // 3
  'Elemental Master', // chapter 5, the last one a game reaches: 4 cleared, campaign finished
];

/** Title for a save's chapter; null before the first chapter has started. */
export function titleForChapter(chapter: number): string | null {
  if (!Number.isFinite(chapter) || chapter < 1) return null;
  const cleared = Math.min(Math.floor(chapter) - 1, TITLES.length - 1);
  return TITLES[cleared] ?? null;
}

/** Starting ladder rating (mirrors RATING_START in game/app/rating-elo.ts; ui must not import it). */
const RATING_BASE = 1500;
/** Rating needed for each title above the base, lowest first. */
const RATING_STEPS: ReadonlyArray<readonly [number, string]> = [
  [RATING_BASE + 1, 'Spark Tamer'],
  [1600, 'Tide Caller'],
  [1700, 'Gale Rider'],
  [1800, 'Stone Warden'],
  [1900, 'Elemental Master'],
];

/** Next rating title above the given rating; null at the top rank (or for non-finite input). */
export function nextRatingStep(rating: number): { readonly at: number; readonly title: string } | null {
  if (!Number.isFinite(rating)) return null;
  for (const [at, title] of RATING_STEPS) if (rating < at) return { at, title };
  return null;
}

/** Tour clears needed for each tour title, lowest first. */
const CLEAR_STEPS: ReadonlyArray<readonly [number, string]> = [
  [1, 'Tour Finisher'],
  [3, 'Tour Veteran'],
  [10, 'Tour Legend'],
];

/** Title for the saved World Tour clear count; null with no clears (or for non-finite input). */
export function titleForTourClears(clears: number): string | null {
  if (!Number.isFinite(clears)) return null;
  let title: string | null = null;
  for (const [min, name] of CLEAR_STEPS) if (clears >= min) title = name;
  return title;
}

/** Title for a ladder rating; null at or below the starting rating (or for non-finite input). */
export function titleForRating(rating: number): string | null {
  if (!Number.isFinite(rating)) return null;
  let title: string | null = null;
  for (const [min, name] of RATING_STEPS) if (rating >= min) title = name;
  return title;
}

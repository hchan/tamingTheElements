/** Cosmetic titles earned from the saved chapter (cleared chapters = chapter - 1). Never affects play. */
const TITLES: readonly string[] = [
  'Wanderer', // chapter 1: nothing cleared yet
  'Spark Tamer', // 1 cleared
  'Tide Caller', // 2
  'Gale Rider', // 3
  'Stone Warden', // 4
  'Elemental Master', // chapter 6+ (5+ cleared, campaign finished)
];

/** Title for a save's chapter; null before the first chapter has started. */
export function titleForChapter(chapter: number): string | null {
  if (!Number.isFinite(chapter) || chapter < 1) return null;
  const cleared = Math.min(Math.floor(chapter) - 1, TITLES.length - 1);
  return TITLES[cleared] ?? null;
}

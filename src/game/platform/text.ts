/** Upper-cases the first character. Leaf in platform so src/ui, src/game/hud and src/game/app may all import it. */
export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** `1 snag`, `2 snags`: appends an "s" unless n is 1. */
export const plural = (n: number, word: string): string => `${String(n)} ${word}${n === 1 ? '' : 's'}`;

/** `40 percent`: spoken slider value, rounded to a whole number. */
export const percentWords = (n: number): string => `${String(Number.isFinite(n) ? Math.round(n) : 0)} percent`;

/** m:ss for whole seconds (floored, clamped at 0, non-finite is 0): `0:07`, `1:05`, `12:00`. */
export const mmss = (secs: number): string => {
  const s = Number.isFinite(secs) ? Math.max(0, Math.floor(secs)) : 0;
  return `${String(Math.floor(s / 60))}:${String(s % 60).padStart(2, '0')}`;
};

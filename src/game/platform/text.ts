/** Upper-cases the first character. Leaf in platform so src/ui, src/game/hud and src/game/app may all import it. */
export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** `1 snag`, `2 snags`: appends an "s" unless n is 1. */
export const plural = (n: number, word: string): string => `${String(n)} ${word}${n === 1 ? '' : 's'}`;

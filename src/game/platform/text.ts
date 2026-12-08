/** Upper-cases the first character. Leaf in platform so src/ui, src/game/hud and src/game/app may all import it. */
export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

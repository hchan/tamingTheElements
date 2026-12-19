/** Changed files eslint can lint (that still exist); shared by the cheap check and the no-laptop-gates step list. */
export function lintableChanged(changed: readonly string[], exists: (p: string) => boolean): string[] {
  return changed.filter((p) => /\.(ts|tsx|mts|cjs|js|mjs)$/.test(p) && exists(p));
}

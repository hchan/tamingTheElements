/**
 * `pool:check --next` parallel cap: the number of independent groups among the launchable ideas. Two ideas are in one group when
 * their text names the same shared file (only one builder may edit it at a time) or both are sim briefs (single sim slot).
 * Every other idea is its own group, so the count is the useful number of parallel builders.
 */
import { hasSimYes } from './pool-check-next';

/** Keys an idea contends on: shared files named in its text, plus `sim` when it is a sim brief. */
export function ideaKeys(text: string, sharedFiles: readonly string[]): string[] {
  return [...sharedFiles.filter((f) => text.includes(f)), ...(hasSimYes(text) ? ['sim'] : [])];
}

/** Connected components of ideas linked by a common key (union-find). Empty input gives 0. */
export function parallelCap(ideas: readonly { slug: string; text: string }[], sharedFiles: readonly string[]): number {
  const parent = ideas.map((_, i) => i);
  const find = (i: number): number => { let r = i; while (parent[r] !== r) r = parent[r] as number; return r; };
  const owner = new Map<string, number>();
  ideas.forEach((idea, i) => {
    for (const k of ideaKeys(idea.text, sharedFiles)) {
      const o = owner.get(k);
      if (o === undefined) owner.set(k, i); else parent[find(i)] = find(o);
    }
  });
  return new Set(ideas.map((_, i) => find(i))).size;
}

export const parallelCapLine = (n: number): string => `parallel cap: ${String(n)}`;

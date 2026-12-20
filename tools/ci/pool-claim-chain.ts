/**
 * Slice chains: when a merged slug has a successor slice (a not-yet-done idea whose `blocked-by` names it), its single sim slot claim
 * is handed to the successor instead of released, so the next slice does not have to re-claim with `--launched`.
 */
import { blockedByValue, blockerSlugs } from './pool-check-deps';

export interface IdeaText { slug: string; text: string }

/** First open idea (in the given order) whose pure-slug-list `blocked-by` names `slug`; undefined when the chain ends here. */
export function successorSlice(slug: string, openIdeas: readonly IdeaText[]): string | undefined {
  for (const i of openIdeas) {
    if (i.slug === slug) continue;
    const v = blockedByValue(i.text);
    if (v !== undefined && blockerSlugs(v)?.includes(slug)) return i.slug;
  }
  return undefined;
}

/** Successor lookup over the open ideas on main (brainstorm, then in-progress), via the caller's git and main-file readers. */
export const chainSuccessorOf = (gitRaw: (a: string[]) => string, readOnMain: (rel: string) => string | undefined) => (slug: string): string | undefined => {
  const open: IdeaText[] = [];
  for (const d of ['brainstorm', 'in-progress']) {
    let names: string[] = [];
    try { names = gitRaw(['ls-tree', '--name-only', 'main', `ideas/${d}/`]).split('\n'); } catch { /* no main */ }
    for (const n of names) {
      const m = /([^/]+)\.md$/.exec(n);
      const t = m ? readOnMain(`ideas/${d}/${m[1] as string}.md`) : undefined;
      if (m && t) open.push({ slug: m[1] as string, text: t });
    }
  }
  return successorSlice(slug, open);
};

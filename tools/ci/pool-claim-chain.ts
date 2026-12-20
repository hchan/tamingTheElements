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

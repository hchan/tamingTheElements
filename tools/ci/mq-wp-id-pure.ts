/** WP id derived from the idea file a branch closes: the `ideas/done/<slug>.md` it adds or changes (mq-add; rc 73 on a mismatch). */
export const closedIdeaSlugs = (changed: readonly string[]): string[] => {
  const slugs = changed.map((f) => /^ideas\/done\/([^/]+)\.md$/.exec(f)?.[1]).filter((s): s is string => s !== undefined);
  return [...new Set(slugs)];
};

export type WpIdResult = { slug: string } | { mismatch: string };

/**
 * No explicit slug: the single closed idea's slug, else the branch-derived fallback.
 * Explicit slug: kept when it names a closed idea or the branch closes none; a mismatch is returned when the branch
 * closes exactly one idea (or several) and the slug is not among them.
 */
export function deriveWpId(explicit: string | undefined, fallback: string, changed: readonly string[]): WpIdResult {
  const closed = closedIdeaSlugs(changed);
  if (explicit) {
    if (closed.length === 0 || closed.includes(explicit)) return { slug: explicit };
    return { mismatch: `slug ${explicit} does not match the idea this branch closes (${closed.map((s) => `ideas/done/${s}.md`).join(', ')}); fix --slug or pass --allow-dup to override` };
  }
  return { slug: closed.length === 1 ? (closed[0] as string) : fallback };
}

/**
 * Open-parent rule for the `--next` stale-ideas check (idea pool-check-stale-ideas-open-parents).
 * A merge subject ending in `(<slug>)` marks an idea merged-but-unmoved, but an audit-slice merge can be named after a parent that is still open.
 * An idea is an open parent, so NOT stale, when (a) any ideas/done/* or docs/design/* text links it as `brainstorm/<slug>.md`, or
 * (b) its own file has an unchecked `- [ ]` item.
 */
export function isOpenParent(slug: string, ideaText: string, linkingTexts: readonly string[]): boolean {
  if (/^\s*[-*]\s*\[ \]/m.test(ideaText)) return true;
  const link = `brainstorm/${slug}.md`;
  return linkingTexts.some((t) => t.includes(link));
}

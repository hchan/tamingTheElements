/**
 * Open-parent rule for the `--next` stale-ideas check (idea pool-check-stale-ideas-open-parents).
 * A merge subject ending in `(<slug>)` marks an idea merged-but-unmoved, but an audit-slice merge can be named after a parent that is still open.
 * An idea is an open parent, so NOT stale, when (a) any ideas/done/* or docs/design/* text links it as `brainstorm/<slug>.md`,
 * (b) its own file has an unchecked `- [ ]` item, or (c) its acceptance waits on a count of nightly or full runs (`watchesRuns`).
 */
const RUN_COUNT = /\b(\d+|two|three|four|five|six|seven)\s+(clean\s+|green\s+|consecutive\s+)*(nightl|full\s+run)/i;
const ACC_HEAD = /^\s*(#{1,6}\s*)?(\*\*)?(acceptance|done when)\b/i;

/** True when an Acceptance / Done when heading section, or an `acceptance:` line, names a count of nightly or full runs. */
export function watchesRuns(ideaText: string): boolean {
  let inSection = false;
  for (const line of ideaText.split('\n')) {
    if (/^#{1,6}\s/.test(line)) inSection = ACC_HEAD.test(line);
    if ((inSection || ACC_HEAD.test(line)) && RUN_COUNT.test(line)) return true;
  }
  return false;
}

export function isOpenParent(slug: string, ideaText: string, linkingTexts: readonly string[]): boolean {
  if (/^\s*[-*]\s*\[ \]/m.test(ideaText)) return true;
  if (watchesRuns(ideaText)) return true;
  const link = `brainstorm/${slug}.md`;
  return linkingTexts.some((t) => t.includes(link));
}

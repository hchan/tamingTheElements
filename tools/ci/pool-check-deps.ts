/**
 * `blocked-by` dependency check for pool:check: an idea whose front-matter `blocked-by` names other ideas is blocked until each one has
 * `ideas/done/<dep>.md` on main (done only on an unmerged branch does not count). Free-text values (owner, backend, ...) stay blocked.
 */
export const EXIT_BLOCKED_BY = 20;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)+$/;

/** Raw front-matter `blocked-by` value (also inside a `sim: no | blocked-by: x` line); undefined when absent, none or empty. */
export function blockedByValue(text: string): string | undefined {
  const fm = /^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? '';
  const v = /(?:^|\|\s*)blocked-by:\s*([^\n|]*)/m.exec(fm)?.[1]?.trim().replace(/^['"]|['"]$/g, '');
  if (v === undefined) return undefined;
  const l = v.toLowerCase();
  return l === '' || /^none\b/.test(l) || l === 'null' || l === '-' ? undefined : v;
}

const tokens = (value: string): string[] => value.replace(/\([^)]*\)/g, ' ').split(/[,;:\s]+/).filter((t) => t !== '' && t !== 'and');

/** Slugs named by the value when it is purely a list of idea slugs (notes in parentheses ignored); else undefined (free text). */
export function blockerSlugs(value: string): string[] | undefined {
  const toks = tokens(value);
  return toks.length > 0 && toks.every((t) => SLUG.test(t)) ? toks : undefined;
}

/** Idea dependencies named by `blocked-by`: all tokens when the value is a pure slug list, else every token that is an existing idea (`isIdea`), even beside free text. */
export function blockerDeps(text: string, isIdea: (slug: string) => boolean): string[] {
  const v = blockedByValue(text);
  if (v === undefined) return [];
  return blockerSlugs(v) ?? tokens(v).filter((t) => SLUG.test(t) && isIdea(t));
}

/** Dependencies of `blocked-by` not done on main. `doneOnMain(slug)` = ideas/done/<slug>.md exists on main; `isIdea` = any idea file on main. */
export function unmergedDeps(text: string, doneOnMain: (slug: string) => boolean, isIdea: (slug: string) => boolean = doneOnMain): string[] {
  return blockerDeps(text, isIdea).filter((d) => !doneOnMain(d));
}

/** Last `## Progress` section's line starting `Blocked:` (after bullet, bold or date): a builder's no-op note; a later Progress section without one clears it. */
export function progressBlocked(text: string): string | undefined {
  const secs = [...text.matchAll(/^##\s+Progress\b[^\n]*\n([\s\S]*?)(?=^##\s|(?![\s\S]))/gm)];
  const last = secs[secs.length - 1]?.[1];
  const hit = last?.split('\n').find((l) => /^[-*>\s]*(?:\*\*)?(?:\d{4}-\d{2}-\d{2}\s+)?Blocked:/i.test(l));
  return hit?.trim().replace(/^[-*>\s]+/, '').slice(0, 100);
}

/** First body line (after the front matter) starting `Blocked until` / `Blocked by` / `blocked-by:` (after bullet, bold or date): a blocker written in prose, not front matter. */
export function bodyBlocked(text: string): string | undefined {
  const body = text.replace(/^---\n[\s\S]*?\n---\n?/, '');
  const hit = body.split('\n').find((l) => /^[-*>\s]*(?:\*\*)?(?:\d{4}-\d{2}-\d{2}\s+)?(?:Blocked\s+(?:until|by)\b|blocked-by:)/i.test(l));
  return hit?.trim().replace(/^[-*>\s]+/, '').slice(0, 100);
}

/** Why the idea is blocked, or undefined when it is not: `dep-a, dep-b not merged to main`, the free text when it names no idea, or a Progress `Blocked:` note. */
export function blockedByReason(text: string, doneOnMain: (slug: string) => boolean, isIdea: (slug: string) => boolean = doneOnMain): string | undefined {
  const front = text.startsWith('---\n') ? (text.slice(4).split(/\n---\n/)[0] ?? '') : '';
  if (/^owner-decision:\s*yes\s*$/m.test(front)) return 'owner-decision: yes';
  const v = blockedByValue(text);
  const note = progressBlocked(text) ?? bodyBlocked(text);
  if (v === undefined) return note;
  if (blockerDeps(text, isIdea).length === 0) return v;
  const open = unmergedDeps(text, doneOnMain, isIdea);
  return open.length ? `${open.join(', ')} not merged to main` : note;
}

/** True when a commit subject on main ends in `(<slug>)`, e.g. `Merge x (my-slug)`. `log` returns all of main's subjects and runs once, on first use. */
export function mergedLookup(log: () => string): (slug: string) => boolean {
  let subjects: string[] | undefined;
  return (slug) => (subjects ??= log().split('\n')).some((l) => l.trimEnd().endsWith(`(${slug})`));
}

/** Dependencies of `blocked-by` merged on main by subject but with no ideas/done file: stale blockers, treated as done. */
export function staleBlockers(text: string, doneOnMain: (slug: string) => boolean, isIdea: (slug: string) => boolean, merged: (slug: string) => boolean): string[] {
  return unmergedDeps(text, doneOnMain, isIdea).filter(merged);
}

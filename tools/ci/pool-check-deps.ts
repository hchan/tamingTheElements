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
  return l === '' || l === 'none' || l === 'null' || l === '-' ? undefined : v;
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

/** Why the idea is blocked, or undefined when it is not: `dep-a, dep-b not merged to main`, or the free text when it names no idea. */
export function blockedByReason(text: string, doneOnMain: (slug: string) => boolean, isIdea: (slug: string) => boolean = doneOnMain): string | undefined {
  const v = blockedByValue(text);
  if (v === undefined) return undefined;
  if (blockerDeps(text, isIdea).length === 0) return v;
  const open = unmergedDeps(text, doneOnMain, isIdea);
  return open.length ? `${open.join(', ')} not merged to main` : undefined;
}

/** Claim refusal text, or '' when the claim may go on: any free-text word in `blocked-by` (mixed with slugs too) refuses; else unmerged dep slugs refuse. */
export function claimBlockMessage(text: string, doneOnMain: (slug: string) => boolean, isIdea: (slug: string) => boolean = doneOnMain): string {
  const v = blockedByValue(text);
  if (v === undefined) return '';
  const free = tokens(v).filter((t) => !SLUG.test(t));
  if (free.length > 0) return `blocked-by free text (${free.join(', ')}) is not an idea slug`;
  const open = unmergedDeps(text, doneOnMain, isIdea);
  return open.length ? `blocked-by ${open.join(', ')} not merged to main` : '';
}

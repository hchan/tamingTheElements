/**
 * `pool:check --next` asked `git show main:ideas/<dir>/<dep>.md` once per dependency and directory (about 45 spawns, 4 s).
 * `mainIdeaLookup` resolves every slug named by a `blocked-by` in ONE `git cat-file --batch-check`; a slug it never saw falls back to `exists`.
 */
import { blockedByValue, blockerSlugs } from './pool-check-deps';
import type { Git } from './pool-done';

export const IDEA_DIRS = ['brainstorm', 'in-progress', 'done'] as const;

export interface MainIdeas { doneOnMain: (slug: string) => boolean; isIdeaOnMain: (slug: string) => boolean }

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)+$/;

/** Slug-shaped tokens of every `blocked-by` value (pure lists and the idea names beside free text alike). */
export function blockedByTokens(texts: readonly string[]): string[] {
  const out = new Set<string>();
  for (const t of texts) {
    const v = blockedByValue(t);
    if (v === undefined) continue;
    for (const tok of blockerSlugs(v) ?? v.replace(/\([^)]*\)/g, ' ').split(/[,;:\s]+/)) if (SLUG.test(tok)) out.add(tok);
  }
  return [...out];
}

/** `exists(rel)` is the slow per-path fallback (a slug outside the batch, or a failed batch). */
export function mainIdeaLookup(git: Git, texts: readonly string[], exists: (rel: string) => boolean): MainIdeas {
  const slugs = blockedByTokens(texts);
  const known = new Map<string, boolean>(); // `<dir>/<slug>` -> exists on main
  if (slugs.length > 0) {
    const keys = slugs.flatMap((s) => IDEA_DIRS.map((d) => `${d}/${s}`));
    try {
      const lines = git(['cat-file', '--batch-check', '--buffer'], `${keys.map((k) => `main:ideas/${k}.md`).join('\n')}\n`).split('\n');
      keys.forEach((k, i) => known.set(k, / blob \d+$/.test(lines[i] ?? '')));
    } catch { known.clear(); }
  }
  const has = (dir: string, slug: string): boolean => known.get(`${dir}/${slug}`) ?? exists(`ideas/${dir}/${slug}.md`);
  return { doneOnMain: (s) => has('done', s), isIdeaOnMain: (s) => IDEA_DIRS.some((d) => has(d, s)) };
}

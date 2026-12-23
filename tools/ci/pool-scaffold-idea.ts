/** `pool:check --claim --scaffold-idea "<title>"`: pure template and a guarded writer for a missing ideas/brainstorm/<slug>.md. */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** The slug rule shared with parseArgs (and `--release`); a dots-only slug is never a file name. */
export const isValidSlug = (slug: string): boolean => /^[\w.-]+$/.test(slug) && !/^\.+$/.test(slug);

/** Placeholder body for Proposed fix and Test: any line that is not exactly `TODO` passes tests/repo/ideas-no-todo-body.test.ts. */
export const FILL_IN = 'Builder fills this in before moving the idea to done.';

/** Pure: idea file text for a title and an ISO date (`status: idea`, as ideas/README.md requires). */
export function ideaTemplate(title: string, date: string): string {
  const t = title.replace(/\s+/g, ' ').trim();
  return `---\nstatus: idea\npriority: low\nadded: ${date}\n---\n\n# ${t}\n\n## Problem\n\n${t}\n\n## Proposed fix\n\n${FILL_IN}\n\n## Test\n\n${FILL_IN}\n`;
}

export type ScaffoldResult = { ok: true; path: string } | { ok: false; reason: string };

/** Writes ideas/brainstorm/<slug>.md under `top`. Refuses an invalid slug, an empty title and any existing file (brainstorm, in-progress or done). */
export function scaffoldIdea(top: string, slug: string, title: string, date: string): ScaffoldResult {
  if (!isValidSlug(slug)) return { ok: false, reason: `invalid slug "${slug}"` };
  if (!title.trim()) return { ok: false, reason: '--scaffold-idea needs a non-empty title' };
  for (const d of ['brainstorm', 'in-progress', 'done']) {
    if (existsSync(join(top, 'ideas', d, `${slug}.md`))) return { ok: false, reason: `ideas/${d}/${slug}.md already exists, not overwriting` };
  }
  const path = join(top, 'ideas/brainstorm', `${slug}.md`);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, ideaTemplate(title, date), { flag: 'wx' });
  return { ok: true, path };
}

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * `idea:move` rewrites `ideas/<folder>/<slug>.md` references when an idea changes folder. A reverted rewrite left a
 * dead path that no other test caught (docs-idea-paths checks only backticked docs/ paths; links.test.ts matches by
 * file name). Every such reference in tracked docs, README, CLAUDE.md and .claude markdown must exist exactly.
 */
const root = resolve(import.meta.dirname, '../..');
const FOLDERS = ['brainstorm', 'in-progress', 'done'];
const refRe = /ideas\/(brainstorm|in-progress|done)\/([A-Za-z0-9._-]+\.md)/g;

/** Dead references in `text`, each as `file:line path (now in ideas/<folder>/)` or `(not found)`. */
function deadIdeaRefs(file: string, text: string, exists: (p: string) => boolean): string[] {
  const dead: string[] = [];
  text.split('\n').forEach((line, i) => {
    for (const m of line.matchAll(refRe)) {
      const path = m[0];
      if (exists(path)) continue;
      const slug = m[2] ?? '';
      const now = FOLDERS.find((d) => exists(`ideas/${d}/${slug}`));
      dead.push(`${file}:${String(i + 1)} ${path} (${now ? `now in ideas/${now}/` : 'not found'})`);
    }
  });
  return dead;
}

function trackedMarkdown(): string[] {
  const out = execFileSync('git', ['ls-files', '-z', 'docs', 'README.md', 'CLAUDE.md', '.claude'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  return out.split('\0').filter((f) => f.endsWith('.md') && existsSync(join(root, f)));
}

describe('docs ideas links', () => {
  it('every ideas/<folder>/<slug>.md reference in docs, README, CLAUDE.md and .claude exists', () => {
    const exists = (p: string): boolean => existsSync(join(root, p));
    const dead = trackedMarkdown().flatMap((f) => deadIdeaRefs(f, readFileSync(join(root, f), 'utf8'), exists));
    expect(dead).toEqual([]);
  });

  it('reports file:line and the folder the slug lives in now', () => {
    const present = new Set(['ideas/done/a.md']);
    const exists = (p: string): boolean => present.has(p);
    expect(deadIdeaRefs('docs/X.md', 'ok\nsee ideas/brainstorm/a.md and ideas/done/a.md, ideas/done/zz.md', exists)).toEqual([
      'docs/X.md:2 ideas/brainstorm/a.md (now in ideas/done/)',
      'docs/X.md:2 ideas/done/zz.md (not found)',
    ]);
  });
});

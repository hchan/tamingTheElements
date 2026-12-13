import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * `idea:move` rewrites `ideas/<folder>/<slug>.md` references when an idea changes folder. A reverted rewrite left a
 * dead path that no other test caught (docs-idea-paths checks only backticked docs/ paths; links.test.ts matches by
 * file name). Every such reference in tracked docs, README, CLAUDE.md and .claude markdown must exist exactly.
 */
import { repoRoot as root } from './helpers/repo-root';
const refRe = /ideas\/([a-z][a-z0-9-]*)\/([A-Za-z0-9._-]+\.md)/g;

/** Real `ideas/` subfolders, from tracked files (brainstorm, done, epics, ...; in-progress exists only while an idea is in it, the VCS does not track an empty folder). */
function ideaFolders(): string[] {
  const out = execFileSync('git', ['ls-files', '-z', 'ideas'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 60_000 });
  const dirs = new Set<string>();
  for (const f of out.split('\0')) {
    const m = /^ideas\/([^/]+)\//.exec(f);
    if (m?.[1]) dirs.add(m[1]);
  }
  return [...dirs];
}

/** Dead references in `text`, each as `file:line path (now in ideas/<folder>/)` or `(not found)`. */
function deadIdeaRefs(file: string, text: string, exists: (p: string) => boolean, folders: string[]): string[] {
  const dead: string[] = [];
  text.split('\n').forEach((line, i) => {
    for (const m of line.matchAll(refRe)) {
      const path = m[0];
      if (exists(path)) continue;
      const slug = m[2] ?? '';
      if (!folders.includes(m[1] ?? '')) {
        dead.push(`${file}:${String(i + 1)} ${path} (no such folder ideas/${m[1] ?? ''}/)`);
        continue;
      }
      const now = folders.find((d) => exists(`ideas/${d}/${slug}`));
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
    timeout: 60_000,
  });
  return out.split('\0').filter((f) => f.endsWith('.md') && existsSync(join(root, f)));
}

describe('docs ideas links', () => {
  it('every ideas/<folder>/<slug>.md reference in docs, README, CLAUDE.md and .claude exists', () => {
    const exists = (p: string): boolean => existsSync(join(root, p));
    const folders = ideaFolders();
    const files = trackedMarkdown();
    expect(files.length, 'trackedMarkdown() is nearly empty, the scan would pass vacuously').toBeGreaterThan(10);
    const dead = files.flatMap((f) => deadIdeaRefs(f, readFileSync(join(root, f), 'utf8'), exists, folders));
    expect(dead).toEqual([]);
  });

  it('reports file:line and the folder the slug lives in now', () => {
    const present = new Set(['ideas/done/a.md']);
    const exists = (p: string): boolean => present.has(p);
    const folders = ['brainstorm', 'done', 'epics'];
    expect(deadIdeaRefs('docs/X.md', 'ok\nsee ideas/brainstorm/a.md and ideas/done/a.md, ideas/done/zz.md', exists, folders)).toEqual([
      'docs/X.md:2 ideas/brainstorm/a.md (now in ideas/done/)',
      'docs/X.md:2 ideas/done/zz.md (not found)',
    ]);
  });

  it('checks every real ideas folder and flags folders that do not exist', () => {
    const present = new Set(['ideas/done/a.md', 'ideas/epics/e.md']);
    const exists = (p: string): boolean => present.has(p);
    const folders = ['brainstorm', 'done', 'epics'];
    const text = 'ideas/epics/e.md ok; ideas/epics/a.md wrong folder; ideas/archive/a.md; ideas/<folder>/<slug>.md';
    expect(deadIdeaRefs('docs/Y.md', text, exists, folders)).toEqual([
      'docs/Y.md:1 ideas/epics/a.md (now in ideas/done/)',
      'docs/Y.md:1 ideas/archive/a.md (no such folder ideas/archive/)',
    ]);
  });

  it('lists the real ideas subfolders', () => {
    expect(ideaFolders()).toEqual(expect.arrayContaining(['brainstorm', 'done', 'epics']));
  });
});

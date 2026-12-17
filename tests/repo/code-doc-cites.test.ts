import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';

// Code and docs cite `FUN-DESIGN 2.N` and name docs/ideas paths in comments; this keeps both from rotting.
const skipDirs = new Set(['node_modules', '.git', 'dist', '.scratch', '.oracle', 'coverage']);
const exts = /\.(ts|tsx|js|mjs|cjs|sh|md|json|css|html)$/;

function walk(dir: string): string[] {
  return readdirSync(resolve(root, dir), { withFileTypes: true }).flatMap((e) =>
    skipDirs.has(e.name)
      ? []
      : e.isDirectory()
        ? walk(`${dir}/${e.name}`)
        : exts.test(e.name)
          ? [`${dir}/${e.name}`]
          : [],
  );
}

const citeRe = /FUN-DESIGN\s+(2\.\d+[a-z]?)(?!\w)/g;
const pathRe = /\b((?:docs|\.claude|ideas)\/[\w./-]*?[\w-]\.md)\b/g;

/** Section ids ("2.3a") of every `## 2.x` to `#### 2.x` heading. */
function sectionIds(doc: string): Set<string> {
  return new Set(
    [...doc.matchAll(/^#{2,4}[ \t]+(2\.\d+[a-z]?)(?=[\s.:])/gm)].map((m) => m[1] ?? ''),
  );
}

function badCites(text: string, ids: Set<string>): string[] {
  return [...text.matchAll(citeRe)].map((m) => m[1] ?? '').filter((id) => !ids.has(id));
}

function deadPaths(text: string, exists: (p: string) => boolean, ideas: Set<string>): string[] {
  return [...text.matchAll(pathRe)]
    .map((m) => m[1] ?? '')
    .filter((p) => {
      const name = p.split('/').pop() ?? '';
      if (name.length <= 4) return false; // `x.md` style placeholders
      return p.startsWith('ideas/') ? !ideas.has(name) && !exists(p) : !exists(p);
    });
}

const ideaNames = new Set(
  ['brainstorm', 'done', 'in-progress', 'epics'].flatMap((d) =>
    walk(`ideas/${d}`).map((f) => f.split('/').pop() ?? ''),
  ),
);
const ids = sectionIds(readFileSync(resolve(root, 'docs/FUN-DESIGN.md'), 'utf8'));
// this file's own self-test plants a bad cite on purpose
const citeFiles = ['src', 'tools', 'tests', 'docs']
  .flatMap(walk)
  .filter((f) => !f.endsWith('/code-doc-cites.test.ts'));
const pathFiles = ['src', 'tools'].flatMap(walk).filter((f) => /\.(ts|tsx|js|mjs|cjs|sh)$/.test(f));

describe('code to doc cites', () => {
  it('finds FUN-DESIGN sections', () => {
    expect(ids.has('2.1')).toBe(true);
    expect(ids.has('2.3a')).toBe(true);
  });

  it('every FUN-DESIGN 2.N cite matches a heading in docs/FUN-DESIGN.md', () => {
    const bad = citeFiles.flatMap((f) =>
      badCites(readFileSync(resolve(root, f), 'utf8'), ids).map((c) => `${f}: FUN-DESIGN ${c}`),
    );
    expect(bad).toEqual([]);
  });

  it('every docs/.claude/ideas .md path named in src or tools exists', () => {
    const bad = pathFiles.flatMap((f) =>
      deadPaths(
        readFileSync(resolve(root, f), 'utf8'),
        (p) => existsSync(resolve(root, p)),
        ideaNames,
      ).map((p) => `${f}: ${p}`),
    );
    expect(bad).toEqual([]);
  });

  it('flags a bad cite and a dead path, accepts good ones', () => {
    expect(badCites('FUN-DESIGN 2.3a, FUN-DESIGN 2.99 (FUN-DESIGN 2.1)', ids)).toEqual(['2.99']);
    const ex = (p: string): boolean => p === 'docs/FUN-DESIGN.md';
    expect(
      deadPaths('docs/FUN-DESIGN.md docs/NOPE-XYZ.md ideas/done/nope-xyz.md', ex, new Set()),
    ).toEqual(['docs/NOPE-XYZ.md', 'ideas/done/nope-xyz.md']);
  });
});

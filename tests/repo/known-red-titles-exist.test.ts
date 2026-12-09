import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';

// A known-red entry whose spec or title no longer exists is not tracking anything.

interface Entry {
  file: string;
  titleIncludes: string;
}

const TITLE_RE = /\b(?:test|it)(?:\.\w+)*\(\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g;
const FIXTURE = 'tests/repo/fixtures/known-red-title.fixture.txt';

function titlesOf(source: string): string[] {
  return [...source.matchAll(TITLE_RE)].map((m) => m[2] ?? '');
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^$()|[\]{}\\]/g, '\\$&');
}

/** Template titles: each `${...}` becomes `.*`; the entry may also be a plain substring. */
function titleMatches(title: string, includes: string): boolean {
  if (title.includes(includes)) return true;
  const pattern = title.split(/\$\{[^}]*\}/).map(escapeRe).join('.*');
  return new RegExp(pattern).test(includes);
}

/** Returns one reason per stale entry. */
function staleEntries(entries: Entry[], root: string): string[] {
  const out: string[] = [];
  for (const e of entries) {
    const path = resolve(root, e.file);
    if (!existsSync(path)) {
      out.push(`${e.file}: spec file does not exist (titleIncludes "${e.titleIncludes}")`);
      continue;
    }
    const titles = titlesOf(readFileSync(path, 'utf8'));
    if (!titles.some((t) => titleMatches(t, e.titleIncludes))) {
      out.push(`${e.file}: no test( title matches "${e.titleIncludes}"`);
    }
  }
  return out;
}

const entries = (JSON.parse(readFileSync(resolve(ROOT, 'tools/ci/known-red.json'), 'utf8')) as { entries: Entry[] })
  .entries;

describe('known-red entries match a real spec and title', () => {
  it('every entry in tools/ci/known-red.json is still present in its spec', () => {
    expect(staleEntries(entries, ROOT)).toEqual([]);
  });

  it('goes red on a fixture with a renamed title or a missing spec', () => {
    expect(staleEntries([{ file: FIXTURE, titleIncludes: 'original title 7 here' }], ROOT)).toEqual([]);
    const renamed = staleEntries([{ file: FIXTURE, titleIncludes: 'renamed title 7 here' }], ROOT);
    expect(renamed).toHaveLength(1);
    expect(renamed[0]).toContain('no test( title matches');
    const missing = staleEntries([{ file: 'tests/e2e/nope.spec.ts', titleIncludes: 'x' }], ROOT);
    expect(missing[0]).toContain('does not exist');
  });
});

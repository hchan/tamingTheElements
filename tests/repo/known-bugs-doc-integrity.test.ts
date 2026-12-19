import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';

const PATH_RE = /`((?:src|tests)\/[A-Za-z0-9_./-]+\.test\.ts)`/g;

interface Row {
  slug: string;
  text: string;
}

/** The bug-table rows of KNOWN-BUGS.md (lines starting with a backticked slug cell). */
export function rows(doc: string): Row[] {
  return doc.split('\n').flatMap((text) => {
    const m = /^\| `([a-z0-9-]+)` \|/.exec(text);
    return m ? [{ slug: m[1] as string, text }] : [];
  });
}

/** Cited test files that do not exist, and single-src-file rows claiming `it.fails` whose file has none. */
export function problems(doc: string, read: (p: string) => string | null): string[] {
  const out: string[] = [];
  for (const { slug, text } of rows(doc)) {
    const paths = [...text.matchAll(PATH_RE)].map((m) => m[1] as string);
    for (const path of paths) {
      const src = read(path);
      if (src === null) {
        out.push(`${slug}: cited test ${path} does not exist`);
        continue;
      }
      const onlySrcPath = paths.filter((p) => p.startsWith('src/')).length === 1;
      if (text.includes('`it.fails`') && path.startsWith('src/') && onlySrcPath && !src.includes('it.fails(')) {
        out.push(`${slug}: ${path} has no it.fails(`);
      }
    }
  }
  return out;
}

const read = (p: string): string | null => {
  const f = resolve(root, p);
  return existsSync(f) ? readFileSync(f, 'utf8') : null;
};
const doc = readFileSync(resolve(root, 'docs/legacy/KNOWN-BUGS.md'), 'utf8');

describe('KNOWN-BUGS.md integrity', () => {
  it('every cited test file exists and every it.fails claim is backed by a file', () => {
    expect(problems(doc, read)).toEqual([]);
  });

  it('flags a planted missing file and a planted it.fails claim without one', () => {
    const planted = [
      '| `x-one` | d | `a.js:1` | TBD | `src/core/nope/missing.test.ts` (`it.fails`) | TBD |',
      '| `x-two` | d | `a.js:1` | TBD | `src/core/rules/describe.test.ts` (`it.fails`) | TBD |',
    ].join('\n');
    expect(problems(planted, read)).toHaveLength(2);
  });

  it('every KNOWN-BUG:<slug> tag in src/core names a row of the doc', () => {
    const out = execFileSync('git', ['grep', '-h', '-o', '-E', 'KNOWN-BUG:[a-z][a-z0-9-]+', '--', 'src/core'], {
      cwd: root,
      encoding: 'utf8',
      timeout: 30_000,
    });
    const slugs = new Set(rows(doc).map((r) => r.slug));
    const tags = [...new Set(out.split('\n').filter(Boolean).map((t) => t.slice('KNOWN-BUG:'.length)))];
    expect(tags.filter((t) => !slugs.has(t))).toEqual([]);
  });
});

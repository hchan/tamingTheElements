import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, posix } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as root } from './helpers/repo-root';

// A comment saying a module is "not wired" goes stale once a production file imports it. Fails on such a comment.
const all = execFileSync('git', ['ls-files', 'src', 'tests'], { cwd: root, encoding: 'utf8', timeout: 30_000 })
  .split('\n')
  .filter((f) => /\.tsx?$/.test(f) && !f.endsWith('.d.ts'));
const isTest = (f: string): boolean =>
  f.startsWith('tests/') || f.startsWith('src/testing/') || /\.(test|spec)\.tsx?$/.test(f);
const exts = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'];

function resolveSpec(set: Set<string>, from: string, spec: string): string | undefined {
  let base: string;
  if (spec.startsWith('@game/')) base = `src/game/${spec.slice(6)}`;
  else if (spec.startsWith('@ui/')) base = `src/ui/${spec.slice(4)}`;
  else if (spec.startsWith('.')) base = posix.join(dirname(from), spec);
  else return undefined;
  base = base.replace(/\.js$/, '');
  return exts.map((e) => base + e).find((p) => set.has(p));
}

const SPEC = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)['"]([^'"]+)['"]/g;

/** Files (path -> text) whose comments say "not wired" although another non-test file in `files` imports them. */
function staleNotWired(files: Record<string, string>): string[] {
  const imported = new Set<string>();
  const known = new Set(Object.keys(files));
  for (const [f, text] of Object.entries(files)) {
    if (isTest(f)) continue;
    for (const m of text.matchAll(SPEC)) {
      const target = resolveSpec(known, f, m[1] ?? '');
      if (target && target !== f) imported.add(target);
    }
  }
  return Object.entries(files)
    .filter(([f, text]) => !isTest(f) && /not wired/i.test(text) && imported.has(f))
    .map(([f]) => f);
}

describe('not-wired comments tell the truth', () => {
  it('no non-test src file says "not wired" while a production file imports it', () => {
    const files: Record<string, string> = {};
    for (const f of all) if (!isTest(f)) files[f] = readFileSync(`${root}/${f}`, 'utf8');
    expect(staleNotWired(files)).toEqual([]);
  });
  it('flags a planted stale comment', () => {
    const files = {
      'src/game/app/a.ts': '// Not wired to any menu yet.\nexport const a = 1;\n',
      'src/game/app/b.ts': "import { a } from './a';\nexport const b = a;\n",
    };
    expect(staleNotWired(files)).toEqual(['src/game/app/a.ts']);
  });
});

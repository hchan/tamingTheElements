import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as ROOT } from './helpers/repo-root';

// Gitignored opt-in files are meant to be absent.
const OPT_IN = /agent-pool\.(on|target)|sim-hold\.on|pc-gate\.on/;
const PATH_RE = /(?:tools|docs|src|\.claude|tests|ideas)\/[A-Za-z0-9_./-]*[A-Za-z0-9_]/g;
const PNPM_BUILTIN = new Set(['exec', 'install', 'dlx', 'add']);

function badClaims(text: string, scripts: ReadonlySet<string>, exists: (p: string) => boolean): string[] {
  const bad: string[] = [];
  for (const m of text.matchAll(/pnpm (?:run )?([a-z][A-Za-z0-9:_-]*)/g)) {
    const name = m[1] ?? '';
    if (name.endsWith(':')) continue; // `pnpm gpu:*` glob
    if (!scripts.has(name) && !PNPM_BUILTIN.has(name)) bad.push(`pnpm ${name}`);
  }
  for (const m of text.matchAll(PATH_RE)) {
    const p = m[0];
    if (OPT_IN.test(p)) continue;
    if (!exists(p)) bad.push(p);
  }
  return bad;
}

describe('.claude/rules cite only things that exist', () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
  const scripts = new Set(Object.keys(pkg.scripts));
  const exists = (p: string): boolean => existsSync(join(ROOT, p));

  it('detects a planted bad path and script', () => {
    expect(badClaims('see `tools/ci/nope-zzz.ts` and `pnpm nope:zzz`', scripts, exists)).toEqual([
      'pnpm nope:zzz',
      'tools/ci/nope-zzz.ts',
    ]);
  });

  const dir = join(ROOT, '.claude/rules');
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.md'))) {
    it(`${f} has no stale pnpm script or path`, () => {
      expect(badClaims(readFileSync(join(dir, f), 'utf8'), scripts, exists)).toEqual([]);
    });
  }
});

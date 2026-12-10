import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as ROOT } from './helpers/repo-root';
const BUILTINS = new Set([
  'install', 'i', 'add', 'remove', 'rm', 'update', 'up', 'exec', 'dlx', 'run', 'audit', 'store',
  'config', 'list', 'ls', 'outdated', 'prune', 'rebuild', 'link', 'unlink', 'pack', 'publish',
  'init', 'why', 'fetch', 'dedupe', 'patch', 'env', 'create', 'setup', 'approve-builds',
]);

/** Offenders in one workflow text: unknown pnpm scripts and missing tools/ or scripts/ files. */
export function findOffenders(
  yml: string,
  scripts: ReadonlySet<string>,
  fileExists: (p: string) => boolean,
): string[] {
  const out: string[] = [];
  for (const m of yml.matchAll(/(?:corepack|run:|&&|;|\|\|)[ \t]+pnpm((?:[ \t]+-[-\w]+)*)[ \t]+(run[ \t]+)?([\w:.-]+)/g)) {
    const name = m[3] ?? '';
    if (!m[2] && BUILTINS.has(name)) continue;
    if (!scripts.has(name)) out.push(`pnpm script "${name}" not in package.json`);
  }
  for (const m of yml.matchAll(/\b((?:tools|scripts)\/[\w./-]*\w\.\w+)/g)) {
    const p = m[1] ?? '';
    if (!fileExists(p)) out.push(`path "${p}" does not exist`);
  }
  return out;
}

describe('workflow script references', () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
  const scripts = new Set(Object.keys(pkg.scripts));
  const exists = (p: string): boolean => existsSync(join(ROOT, p));

  it('every pnpm script and tools/scripts path in .github/workflows exists', () => {
    const dir = join(ROOT, '.github/workflows');
    const bad: string[] = [];
    for (const f of readdirSync(dir).filter((n) => /\.ya?ml$/.test(n))) {
      for (const o of findOffenders(readFileSync(join(dir, f), 'utf8'), scripts, exists)) bad.push(`${f}: ${o}`);
    }
    expect(bad, bad.join('\n')).toEqual([]);
  });

  it('reports a renamed script and a missing path in a fake workflow', () => {
    const base = join(ROOT, '.scratch', 'workflow-script-refs');
    mkdirSync(base, { recursive: true });
    const dir = mkdtempSync(join(base, 'fx-'));
    mkdirSync(join(dir, 'tools'));
    writeFileSync(join(dir, 'tools', 'real.ts'), '');
    const yml = [
      '- run: corepack pnpm install --frozen-lockfile',
      '- run: corepack pnpm -s gone:script --x',
      '- run: pnpm run also-gone',
      '- run: corepack pnpm exec tsx tools/nope/missing.ts',
      '- run: corepack pnpm exec tsx tools/real.ts',
      '- run: corepack pnpm lint',
    ].join('\n');
    const got = findOffenders(yml, new Set(['lint']), (p) => existsSync(join(dir, p)));
    expect(got).toEqual([
      'pnpm script "gone:script" not in package.json',
      'pnpm script "also-gone" not in package.json',
      'path "tools/nope/missing.ts" does not exist',
    ]);
  });
});

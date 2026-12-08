/**
 * Maps changed files to the tests/repo guard tests that read them (idea rebase-builders-run-src-guards), so a rebase fixer
 * resolving a conflict in src/ runs the source guards too. `tsx tools/ci/guards-for-files.ts [base=main]` prints one test file per line.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Pure: does `source` mention `path` as its repo-relative path or its basename inside a path-like literal. */
export function mentionsPath(source: string, path: string): boolean {
  if (source.includes(path)) return true;
  const base = posix.basename(path);
  if (!base) return false;
  const esc = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`['"\`/]${esc}['"\`]`).test(source);
}

/** Pure: sorted keys of `tests` (test path -> source text) whose source mentions any of `changed`. A test never maps to itself. */
export function guardsForFiles(changed: readonly string[], tests: Readonly<Record<string, string>>): string[] {
  return Object.keys(tests)
    .filter((t) => changed.some((c) => c !== t && mentionsPath(tests[t] ?? '', c)))
    .sort();
}

export function changedFiles(base: string): string[] {
  const out = execFileSync('git', ['diff', '--name-only', `${base}...HEAD`], { encoding: 'utf8' });
  return out.split('\n').filter(Boolean);
}

export function readRepoTests(root: string): Record<string, string> {
  const dir = join(root, 'tests', 'repo');
  const tests: Record<string, string> = {};
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.test.ts'))) tests[`tests/repo/${f}`] = readFileSync(join(dir, f), 'utf8');
  return tests;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const base = process.argv[2] ?? 'main';
  const root = join(fileURLToPath(import.meta.url), '..', '..', '..');
  const files = process.argv.length > 3 ? process.argv.slice(3) : changedFiles(base);
  for (const t of guardsForFiles(files, readRepoTests(root))) console.log(t);
}

import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';

/** Tests must not use os.tmpdir() (repo rule: no /tmp); fixtures go under the gitignored .scratch/. */
const LEGACY_TMPDIR_USERS = [
  'gate.test.ts',
  'merge-queue-no-laptop-gates.test.ts',
  'merge-queue-optimistic.test.ts',
  'merge-queue-lock.test.ts',
];
const SELF = 'no-tmpdir-in-tests.test.ts';
const SKIP_DIRS = new Set(['node_modules', '.scratch', '.git']);
const ROOTS = ['src', 'tools', 'tests'];

/** Every .ts/.mts file under dir, recursively, skipping node_modules, .scratch and .claude/worktrees. */
function walk(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (!SKIP_DIRS.has(e.name) && !(e.name === 'worktrees' && basename(dir) === '.claude')) walk(join(dir, e.name), out);
    } else if (/\.m?ts$/.test(e.name)) out.push(join(dir, e.name));
  }
  return out;
}

/** Files under `root`/{src,tools,tests} (relative paths) that call tmpdir() and are not allowlisted. */
function findTmpdirUsers(root: string): { scanned: number; bad: string[] } {
  const files = ROOTS.flatMap((r) => {
    try {
      return walk(join(root, r));
    } catch {
      return [];
    }
  });
  const bad = files
    .filter((f) => basename(f) !== SELF && !LEGACY_TMPDIR_USERS.includes(basename(f)))
    .filter((f) => /\btmpdir\s*\(/.test(readFileSync(f, 'utf8')))
    .map((f) => relative(root, f));
  return { scanned: files.length, bad };
}

describe('tmpdir ban', () => {
  it('only allowlisted legacy files call tmpdir() anywhere in src, tools, tests', () => {
    const { scanned, bad } = findTmpdirUsers(process.cwd());
    expect(scanned).toBeGreaterThan(0);
    expect(bad, 'use mkdtempSync(join(resolve(".scratch"), ...)) instead of os.tmpdir()').toEqual([]);
  });

  it('finds a nested planted violation', () => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    const root = mkdtempSync(join(resolve('.scratch'), 'tmpdir-guard-'));
    const nested = join(root, 'tests', 'a', 'b');
    mkdirSync(nested, { recursive: true });
    writeFileSync(join(nested, 'x.test.ts'), "import { tmpdir } from 'node:os';\nconst d = tmpdir();\n");
    mkdirSync(join(root, 'tests', 'node_modules'), { recursive: true });
    writeFileSync(join(root, 'tests', 'node_modules', 'y.test.ts'), 'tmpdir();\n');
    const { scanned, bad } = findTmpdirUsers(root);
    expect(scanned).toBe(1);
    expect(bad).toEqual([join('tests', 'a', 'b', 'x.test.ts')]);
  });
});

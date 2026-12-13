import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';

// Every tools/ci/*.ts with a CLI entry must be reachable: named in package.json, docs/**/*.md, .claude/** or another non-test tools/ file.
// Read-only scan over tracked files; writes nothing.
const tracked = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 60_000 }).split('\n').filter(Boolean);

const CLI_ENTRY = /Usage:|tsx tools\/ci\/|pathToFileURL\(process\.argv\[1\]|import\.meta\.url/;
const isTest = (f: string): boolean => /\.test\.ts$/.test(f);
const cliFiles = tracked.filter((f) => /^tools\/ci\/[^/]+\.ts$/.test(f) && !isTest(f) && CLI_ENTRY.test(readFileSync(join(ROOT, f), 'utf8')));

const readers = tracked.filter(
  (f) => f === 'package.json' || (f.startsWith('docs/') && f.endsWith('.md')) || f.startsWith('.claude/') || (f.startsWith('tools/') && !isTest(f)),
);
const texts = new Map(readers.map((f) => [f, readFileSync(join(ROOT, f), 'utf8')] as const));

describe('tools/ci CLIs are referenced', () => {
  it('finds CLI files', () => {
    expect(cliFiles.length).toBeGreaterThan(20);
  });

  it('every tools/ci CLI basename appears in package.json, docs, .claude or another tools file', () => {
    const orphans = cliFiles.filter((f) => {
      const stem = f.replace(/^tools\/ci\//, '').replace(/\.ts$/, '');
      const re = new RegExp(`(?<![\\w-])${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`);
      return ![...texts].some(([path, text]) => path !== f && re.test(text));
    });
    expect(orphans, 'add the CLI to docs/TESTING.md "Read-only CI helpers" or a package.json script').toEqual([]);
  });
});

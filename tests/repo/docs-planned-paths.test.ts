import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gitInit } from './helpers/git-fixture';
import { existsInRepo } from './helpers/repo-files';
import { repoRoot as ROOT } from './helpers/repo-root';
import { scratchDir } from './helpers/scratch-root';

/** Paths the doc marks "planned" or "does not exist" that are in the repo anyway (ignored leftovers do not count). */
const wronglyPlanned = (root: string, doc: string): string[] => {
  const re = /`([\w./-]+\/[\w./-]+)`(?=[^\n]{0,40}(?:planned|does not exist))/g;
  return [...doc.matchAll(re)].map((m) => m[1] ?? '').filter((p) => existsInRepo(root, p));
};

/** A backticked path followed within 40 chars by "planned" or "does not exist" must really be missing. */
describe('FUN-DESIGN.md does not call existing paths planned', () => {
  it('every path marked planned or non-existent is absent', () => {
    expect(wronglyPlanned(ROOT, readFileSync(join(ROOT, 'docs/FUN-DESIGN.md'), 'utf8'))).toEqual([]);
  });

  it('flags tracked and new paths, not gitignored leftovers', () => {
    const root = scratchDir('planned-paths-');
    try {
      gitInit(root);
      for (const file of ['.gitignore', 'out/report.json', 'tools/real.ts', 'tools/new.ts']) {
        mkdirSync(dirname(join(root, file)), { recursive: true });
        writeFileSync(join(root, file), file === '.gitignore' ? '/out/\n' : '');
      }
      execFileSync('git', ['add', '.gitignore', 'tools/real.ts'], { cwd: root, timeout: 60_000 });
      const doc = ['out/report.json', 'tools/real.ts', 'tools/new.ts', 'tools/missing.ts'].map((p) => `\`${p}\` (planned)`).join('\n');
      expect(wronglyPlanned(root, doc)).toEqual(['tools/real.ts', 'tools/new.ts']);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

import { repoRoot as ROOT } from './helpers/repo-root';
const scratch = join(ROOT, '.scratch', 'touched-specs-quotepath');
mkdirSync(scratch, { recursive: true });
const repo = mkdtempSync(join(scratch, 'repo-'));

const git = (...args: string[]): string =>
  execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...args], { timeout: 60_000, cwd: repo, encoding: 'utf8' });

afterAll(() => {
  rmSync(repo, { recursive: true, force: true });
});

describe('changedFiles with C-quoted paths', () => {
  it('returns non-ASCII, spaced, untracked and deleted paths verbatim, once', () => {
    git('init', '-q', '-b', 'main');
    mkdirSync(join(repo, 'src'));
    writeFileSync(join(repo, 'src/gone.ts'), 'a');
    writeFileSync(join(repo, 'src/base.ts'), 'a');
    git('add', '-A');
    git('commit', '-q', '-m', 'base');
    git('checkout', '-q', '-b', 'topic');
    writeFileSync(join(repo, 'src/é.ts'), 'x');
    writeFileSync(join(repo, 'src/with space.ts'), 'x');
    git('add', '-A');
    git('commit', '-q', '-m', 'topic');
    // é.ts is now in both the committed and the working-tree diff: must appear once.
    writeFileSync(join(repo, 'src/é.ts'), 'y');
    writeFileSync(join(repo, 'src/untracked ü.ts'), 'z');
    unlinkSync(join(repo, 'src/gone.ts'));
    const mod = join(ROOT, 'tools/ci/touched-specs.ts');
    const script = `import { changedFiles } from ${JSON.stringify(mod)}; console.log(JSON.stringify(changedFiles('main')));`;
    const out = execFileSync(join(ROOT, 'node_modules/.bin/tsx'), ['-e', script], { timeout: 180_000, cwd: repo, encoding: 'utf8' });
    expect(JSON.parse(out)).toEqual(['src/gone.ts', 'src/untracked ü.ts', 'src/with space.ts', 'src/é.ts'].sort());
  });
});

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';
import { scratchGit } from './scratch-git-testkit';

const SCRATCH = join(ROOT, '.scratch', 'scratch-git-testkit-test');
let repo: string;

beforeEach(() => {
  mkdirSync(SCRATCH, { recursive: true });
  repo = mkdtempSync(join(SCRATCH, 'repo-'));
});
afterEach(() => { rmSync(repo, { recursive: true, force: true }); });

describe('scratchGit', () => {
  it('commits without any global identity and rev-parse HEAD gives a sha', () => {
    const git = scratchGit(repo);
    git('init', '-q', '-b', 'main');
    writeFileSync(join(repo, 'a.txt'), 'x\n');
    git('add', '-A');
    git('commit', '-q', '-m', 'base');
    expect(git('rev-parse', 'HEAD')).toMatch(/^[0-9a-f]{40}/);
  });
});

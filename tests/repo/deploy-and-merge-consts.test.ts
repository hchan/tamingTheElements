import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BUILD_DIR, PAGES_BRANCH, SCRATCH_ENV } from '../../tools/ci/deploy-pages';

const root = join(__dirname, '..', '..');
const deployDoc = readFileSync(join(root, 'docs/DEPLOYMENT.md'), 'utf8');
// merge-queue.ts is a CLI, so read its text instead of importing it.
const mergeQueueSrc = readFileSync(join(root, 'tools/ci/merge-queue.ts'), 'utf8');

describe('deploy-pages constants that docs quote', () => {
  it.each([
    ['PAGES_BRANCH', PAGES_BRANCH, 'gh-pages'],
    ['BUILD_DIR', BUILD_DIR, 'dist-pages'],
    ['SCRATCH_ENV', SCRATCH_ENV, 'TTE_DEPLOY_SCRATCH'],
  ])('%s is %s and docs/DEPLOYMENT.md mentions it', (_name, actual, expected) => {
    expect(actual).toBe(expected);
    expect(deployDoc).toContain(expected);
  });
});

describe('merge-queue ADDITIVE_FILES', () => {
  it('is exactly REPO-MAP and src/core/index.ts', () => {
    const m = /export const ADDITIVE_FILES\s*=\s*\[([^\]]*)\]/.exec(mergeQueueSrc);
    expect(m).not.toBeNull();
    const items = [...(m?.[1] ?? '').matchAll(/'([^']+)'/g)].map((x) => x[1]);
    expect(items).toEqual(['docs/REPO-MAP.md', 'src/core/index.ts']);
  });
});

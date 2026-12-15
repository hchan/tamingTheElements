import { describe, expect, it } from 'vitest';
import { isRatchetStep, ratchetUntrackedKeep, untrackedRatchetInputs } from '../../tools/ci/merge-queue-pure';

const REPO_STEP = ['pnpm', 'exec', 'vitest', 'run', '--project', 'repo'];

describe('isRatchetStep', () => {
  it('accepts the repo vitest step', () => {
    expect(isRatchetStep(REPO_STEP)).toBe(true);
  });
  it('rejects other projects, other tools and missing flags', () => {
    expect(isRatchetStep(['pnpm', 'exec', 'vitest', 'run', '--project', 'dom'])).toBe(false);
    expect(isRatchetStep(['pnpm', 'typecheck'])).toBe(false);
    expect(isRatchetStep(['vitest', 'run', 'repo'])).toBe(false);
    expect(isRatchetStep([])).toBe(false);
  });
});

describe('untrackedRatchetInputs', () => {
  it('keeps only ideas/ and tests/e2e/ prefixes', () => {
    const files = ['ideas/brainstorm/a.md', 'tests/e2e/x.spec.ts', 'src/core/a.ts', 'tests/repo/b.test.ts', 'docs/ideas/c.md'];
    expect(untrackedRatchetInputs(files)).toEqual(['ideas/brainstorm/a.md', 'tests/e2e/x.spec.ts']);
    expect(untrackedRatchetInputs([])).toEqual([]);
  });
});

describe('ratchetUntrackedKeep', () => {
  const untracked = ['ideas/brainstorm/a.md', 'tests/e2e/x.spec.ts', 'src/core/a.ts'];
  it('returns the untracked inputs named in the output of the ratchet step', () => {
    expect(ratchetUntrackedKeep(REPO_STEP, untracked, 'FAIL ideas/brainstorm/a.md bad front matter')).toEqual(['ideas/brainstorm/a.md']);
  });
  it('returns [] when the output names no untracked input', () => {
    expect(ratchetUntrackedKeep(REPO_STEP, untracked, 'FAIL something else')).toEqual([]);
  });
  it('returns [] for a non-ratchet failed step or a non-input file', () => {
    expect(ratchetUntrackedKeep(['pnpm', 'typecheck'], untracked, 'ideas/brainstorm/a.md')).toEqual([]);
    expect(ratchetUntrackedKeep(REPO_STEP, untracked, 'src/core/a.ts failed')).toEqual([]);
  });
});

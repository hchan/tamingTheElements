import { describe, expect, it } from 'vitest';
import { cheapCheckSteps, ratchetUntrackedKeep } from '../../tools/ci/merge-queue-pure';

const ratchet = (changed: string[]): string[] => cheapCheckSteps(changed, () => false).find((s) => s.includes('vitest')) as string[];

describe('ratchet failure with untracked inputs (clean parent lacks them)', () => {
  const step = ratchet(['ideas/brainstorm/a.md']);
  it('keeps and warns when an untracked ideas/ stub exists', () => {
    expect(ratchetUntrackedKeep(step, ['ideas/brainstorm/stub.md'], 'FAIL ideas-links: ideas/brainstorm/stub.md has no front matter')).toEqual(['ideas/brainstorm/stub.md']);
  });
  it('keeps and warns for an untracked e2e spec', () => {
    expect(ratchetUntrackedKeep(step, ['tests/e2e/new.spec.ts'], 'x tests/e2e/new.spec.ts raw wait')).toEqual(['tests/e2e/new.spec.ts']);
  });
  it('the verdict stands with no untracked ratchet inputs', () => {
    expect(ratchetUntrackedKeep(step, ['docs/x.md', 'src/a.ts'], 'FAIL docs/x.md')).toEqual([]);
  });
  it('the verdict stands for a non-ratchet step', () => {
    expect(ratchetUntrackedKeep(['pnpm', 'typecheck'], ['ideas/brainstorm/stub.md'], 'ideas/brainstorm/stub.md')).toEqual([]);
  });
  it('an unrelated red (file-size) still reverts although untracked stubs exist', () => {
    expect(ratchetUntrackedKeep(step, ['ideas/brainstorm/a.md', 'ideas/brainstorm/b.md'], 'FAIL tests/repo/file-size.test.ts src/big.ts has 900 lines')).toEqual([]);
  });
});

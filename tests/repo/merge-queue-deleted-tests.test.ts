import { describe, expect, it } from 'vitest';
import { deletedTestsMessage } from '../../tools/ci/merge-queue-pure';

describe('merge:queue deleted-test guard', () => {
  it('refuses a deleted test file when the tip subject does not say why', () => {
    expect(deletedTestsMessage('b', ['tests/repo/a.test.ts'], 'Tidy things')).toContain('tests/repo/a.test.ts');
    expect(deletedTestsMessage('b', ['tests/e2e/x.spec.ts'], 'Fix flake')).toContain('tests/e2e/x.spec.ts');
  });
  it('allows it when the subject says split, delete, remove, drop or move', () => {
    for (const s of ['Split big test', 'Delete dead test', 'Remove obsolete spec', 'Drop old test', 'Move test']) {
      expect(deletedTestsMessage('b', ['a.test.ts'], s)).toBeUndefined();
    }
  });
  it('ignores deleted non-test files', () => {
    expect(deletedTestsMessage('b', ['src/a.ts', 'docs/x.md'], 'Tidy')).toBeUndefined();
  });
});

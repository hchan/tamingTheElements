import { describe, expect, it } from 'vitest';
import { deletedTestsMessage } from '../../tools/ci/merge-queue-pure';
import { testDeleteHint } from '../../tools/ci/mq-add-test-delete-pure';
import { readFileSync } from 'node:fs';

describe('mq-add test-deletion hint', () => {
  it('hints with the amend command when a test is deleted and the subject lacks the keywords', () => {
    const h = testDeleteHint('b', ['tests/repo/a.test.ts'], 'Tidy docs');
    expect(h).toContain('rc=9');
    expect(h).toContain('git -C <worktree> commit --amend -m "Split');
    expect(h).not.toContain('\n');
  });
  it('is silent when the subject says split, delete, remove, drop or move', () => {
    for (const w of ['Split', 'delete', 'Remove', 'drop', 'Move']) expect(testDeleteHint('b', ['a.test.ts'], `${w} x`)).toBeUndefined();
  });
  it('is silent when no test file is deleted', () => {
    expect(testDeleteHint('b', ['docs/a.md'], 'Tidy')).toBeUndefined();
    expect(testDeleteHint('b', [], 'Tidy')).toBeUndefined();
  });
  it('agrees with the runner rule', () => {
    for (const s of ['Tidy', 'Split it']) expect(testDeleteHint('b', ['a.test.ts'], s) === undefined).toBe(deletedTestsMessage('b', ['a.test.ts'], s) === undefined);
  });
  it('mq-add.sh calls the helper before queueing', () => {
    const sh = readFileSync('tools/ci/mq-add.sh', 'utf8');
    expect(sh.indexOf('mq-add-test-delete-hint')).toBeGreaterThan(0);
    expect(sh.indexOf('mq-add-test-delete-hint')).toBeLessThan(sh.indexOf('>> "$queue"'));
  });
});

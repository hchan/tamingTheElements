import { describe, expect, it } from 'vitest';
import { blockedByReason } from '../../tools/ci/pool-check-deps';
import { frozenPath } from '../../tools/ci/pool-frozen';

const none = (): boolean => false;

describe('pool:check --next blocked reasons', () => {
  it('front matter owner-decision: yes is blocked with a reason', () => {
    expect(blockedByReason('---\nstatus: idea\nowner-decision: yes\n---\n# x\n', none, none)).toBe('owner-decision: yes');
  });
  it('owner-decision: no, or the words in the body, do not block', () => {
    expect(blockedByReason('---\nstatus: idea\nowner-decision: no\n---\n# x\n', none, none)).toBeUndefined();
    expect(blockedByReason('---\nstatus: idea\n---\n# x\n\nowner-decision: yes\n', none, none)).toBeUndefined();
  });
  it('a frozen path is reported with the path', () => {
    expect(frozenPath('edits tools/ci/merge-queue.ts', {})).toBe('tools/ci/merge-queue.ts');
  });
});

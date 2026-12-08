import { describe, expect, it } from 'vitest';
import { ideaNotMovedMessage } from '../../tools/ci/merge-queue-pure';
import { EXIT_IDEA_NOT_MOVED, RC_TABLE } from '../../tools/ci/mq-rc';

const tip = (...slugs: string[]) => (s: string) => slugs.includes(s);

describe('ideaNotMovedMessage', () => {
  it('refuses when the subject slug is still in brainstorm on the tip', () => {
    const m = ideaNotMovedMessage('Merge hermetic pool test (pool-queue-depth-test-hermetic)', tip('pool-queue-depth-test-hermetic'));
    expect(m).toContain('pnpm idea:move pool-queue-depth-test-hermetic done');
  });
  it('is ok when the idea was moved to done (no brainstorm file)', () => {
    expect(ideaNotMovedMessage('Merge x (my-wp)', tip())).toBeUndefined();
  });
  it('is ok when the subject names a different WP and files other ideas', () => {
    expect(ideaNotMovedMessage('Merge x (my-wp)', tip('new-idea'))).toBeUndefined();
  });
  it('is ok when the subject has no (slug)', () => {
    expect(ideaNotMovedMessage('Merge x', tip('x', 'my-wp'))).toBeUndefined();
  });
  it('has its own exit code in RC_TABLE', () => {
    expect(RC_TABLE.filter((e) => e.code === EXIT_IDEA_NOT_MOVED)).toHaveLength(1);
  });
});

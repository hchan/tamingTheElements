import { describe, expect, it } from 'vitest';
import { doneTwinMessage } from '../../tools/ci/merge-queue-pure';
import { EXIT_DONE_TWIN, rcEntry } from '../../tools/ci/mq-rc';

describe('merge:queue done-twin guard', () => {
  const done = new Set(['a', 'b']);
  const exists = (s: string): boolean => done.has(s);
  it('refuses added brainstorm and in-progress files whose slug is in ideas/done, naming the slugs', () => {
    const m = doneTwinMessage('br', ['ideas/brainstorm/b.md', 'ideas/in-progress/a.md', 'ideas/brainstorm/zzz.md'], exists);
    expect(m).toContain('a, b');
    expect(m).not.toContain('zzz');
  });
  it('allows new slugs, done files and non-idea paths', () => {
    expect(doneTwinMessage('br', ['ideas/brainstorm/new.md', 'ideas/done/a.md', 'docs/a.md', 'ideas/brainstorm/sub/a.md'], exists)).toBeUndefined();
  });
  it('has its own rc 18 in the table', () => {
    expect(EXIT_DONE_TWIN).toBe(18);
    expect(rcEntry(18)?.name).toBe('EXIT_DONE_TWIN');
  });
});

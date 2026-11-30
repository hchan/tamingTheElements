import { describe, expect, it } from 'vitest';
import { planMove, suggestRepoint } from '../../tools/ci/idea-move';

const files = {
  'brainstorm/a.md': '---\nstatus: idea\n---\nsee [b](b.md) and [self](a.md#x)\n```\n[k](a.md)\n```\n',
  'brainstorm/b.md': 'link [a](a.md) [a2](../brainstorm/a.md "t") `[c](a.md)` [web](https://x/a.md)\n',
  'done/c.md': 'old [a](../brainstorm/a.md#frag) [b](../brainstorm/b.md) [d](../done/d.md)\n', 'done/d.md': 'x\n',
};

describe('idea:move planMove', () => {
  const p = planMove(files, 'a', 'done');
  it('renames and sets status', () => {
    expect(p.to).toBe('done/a.md');
    expect(p.files['brainstorm/a.md']).toBeUndefined();
    expect(p.files['done/a.md']).toContain('status: done');
  });
  it('repoints inbound links in all styles, keeps fragments, skips code and urls', () => {
    expect(p.files['brainstorm/b.md']).toBe('link [a](../done/a.md) [a2](../done/a.md "t") `[c](a.md)` [web](https://x/a.md)\n');
    expect(p.files['done/c.md']).toBe('old [a](a.md#frag) [b](../brainstorm/b.md) [d](../done/d.md)\n');
  });
  it('repoints outbound sibling links of the moved file, self links and keeps fenced text', () => {
    expect(p.files['done/a.md']).toContain('[b](../brainstorm/b.md) and [self](a.md#x)');
    expect(p.files['done/a.md']).toContain('[k](a.md)');
  });
  it('suggests a repoint for a dangling link', () => {
    expect(suggestRepoint(Object.keys(p.files), 'brainstorm/b.md', 'a.md')).toBe('../done/a.md');
    expect(suggestRepoint(Object.keys(p.files), 'brainstorm/b.md', 'zzz.md')).toBeNull();
  });
});

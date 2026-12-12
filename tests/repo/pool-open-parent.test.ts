import { describe, expect, it } from 'vitest';
import { isOpenParent } from '../../tools/ci/pool-open-parent';

describe('isOpenParent (stale-ideas skip)', () => {
  it('archon case: slice notes link the parent as brainstorm/<slug>.md, so it is not stale', () => {
    const slice = 'Parent: [archon-special-piece-behaviours](../brainstorm/archon-special-piece-behaviours.md), remaining: flip STILL_CAST_ENABLED.';
    expect(isOpenParent('archon-special-piece-behaviours', '---\nstatus: idea\n---\n# x', [slice])).toBe(true);
  });
  it('an unchecked item in the idea file keeps it open', () => {
    expect(isOpenParent('a', '# a\n- [x] one\n- [ ] two', [])).toBe(true);
  });
  it('a genuinely finished idea with no links and no open items is still stale', () => {
    expect(isOpenParent('a', '# a\n- [x] one', ['see brainstorm/other.md', 'brainstorm/a-b.md'])).toBe(false);
  });
});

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
  it('3 clean nightlies in an Acceptance section is watched, not stale', () => {
    expect(isOpenParent('a', '# a\n## Acceptance\n- 3 clean nightlies in a row\n', [])).toBe(true);
  });
  it('an acceptance: line naming five full runs is watched', () => {
    expect(isOpenParent('a', '# a\nacceptance: five full runs green\n', [])).toBe(true);
  });
  it('a nightly count outside an acceptance section does not hold it open', () => {
    expect(isOpenParent('a', '# a\n## Findings\n3 clean nightlies were seen\n', [])).toBe(false);
  });
  it('a plain merged idea with an ordinary acceptance is still stale', () => {
    expect(isOpenParent('a', '# a\n## Acceptance\n- tests pass\n', [])).toBe(false);
  });
});

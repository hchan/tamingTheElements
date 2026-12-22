import { describe, expect, it } from 'vitest';
import { movedToDone, rc21Hints } from '../../tools/ci/mq-rc21-hints';

const move = 'R090\tideas/in-progress/foo.md\tideas/done/foo.md\nM\tsrc/a.ts';

describe('mq rc=21 fix hints', () => {
  it('names a done idea without an added: date', () => {
    const h = rc21Hints(['tests/repo/ideas-done-added.test.ts :: ideas/done added date every done idea has an added: YYYY-MM-DD line'], {
      nameStatus: move, doneWithoutAdded: ['ideas/done/foo.md'], citations: [],
    });
    expect(h).toHaveLength(1);
    expect(h[0]).toContain('ideas/done/foo.md');
    expect(h[0]).toContain('added:');
  });

  it('names the spec citing a stale in-progress idea path and the new path', () => {
    const h = rc21Hints(['tests/repo/e2e-idea-paths.test.ts :: every cited idea exists'], {
      nameStatus: move, doneWithoutAdded: [], citations: [{ file: 'tests/e2e/x.spec.ts', cited: 'ideas/in-progress/foo.md' }],
    });
    expect(h).toEqual(['tests/e2e/x.spec.ts cites ideas/in-progress/foo.md: change it to ideas/done/foo.md (e2e-idea-paths)']);
  });

  it('gives no hint for an unknown red', () => {
    expect(rc21Hints(['tests/repo/other.test.ts :: something'], { nameStatus: move, doneWithoutAdded: ['ideas/done/foo.md'], citations: [{ file: 'tests/e2e/x.spec.ts', cited: 'ideas/in-progress/foo.md' }] })).toEqual([]);
  });

  it('movedToDone lists adds and renames into ideas/done only', () => {
    expect(movedToDone(`${move}\nA\tideas/done/bar.md\nA\tideas/brainstorm/baz.md`)).toEqual([
      { path: 'ideas/done/foo.md', slug: 'foo' },
      { path: 'ideas/done/bar.md', slug: 'bar' },
    ]);
  });
});

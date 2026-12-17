import { describe, expect, it } from 'vitest';
import { ideaMovesFromNameStatus, repointMovedIdeaLinks } from '../../tools/ci/merge-queue-idea-links';

describe('merge-queue idea link repoint', () => {
  const moves = ideaMovesFromNameStatus(['R100\tideas/brainstorm/x.md\tideas/done/x.md', 'M\tideas/done/y.md', 'R90\tsrc/a.ts\tsrc/b.ts', 'R100\tideas/done/q.md\tideas/done/r.md']);
  it('finds only folder moves of ideas', () => {
    expect(moves).toEqual([{ from: 'brainstorm/x.md', to: 'done/x.md' }]);
  });
  it('repoints links to the moved idea and leaves others alone', () => {
    const files = {
      'done/x.md': 'see [z](../epics/z.md)\n',
      'done/y.md': 'a [x](../brainstorm/x.md#f) b [w](w.md) [web](https://e/x.md)\n',
      'done/w.md': 'w\n',
      'epics/z.md': 'e [x](../brainstorm/x.md) [w](../done/w.md)\n',
    };
    expect(repointMovedIdeaLinks(files, moves)).toEqual({
      'done/y.md': 'a [x](x.md#f) b [w](w.md) [web](https://e/x.md)\n',
      'epics/z.md': 'e [x](../done/x.md) [w](../done/w.md)\n',
    });
  });
  it('is a no-op when links already point at the new folder', () => {
    expect(repointMovedIdeaLinks({ 'done/x.md': 'x\n', 'done/y.md': '[x](x.md)\n' }, moves)).toEqual({});
  });
});

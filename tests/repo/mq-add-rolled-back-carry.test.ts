import { describe, expect, it } from 'vitest';
import { carriedFromRolledBack, carryMessage, parseDiffTreeBlobs } from '../../tools/ci/mq-add-rolled-back-carry-pure';
import { MQ_ADD_ROLLED_BACK_CARRY } from '../../tools/ci/mq-rc';

const rolledBack = [{ sha: '3bf62152e0000', subject: 'Merge boot defer audio (e2e-boot-defer-audio-1223)', blobs: { 'src/a.ts': 'aaa111' } }];

describe('mq-add rolled-back carry precheck', () => {
  it('refuses a branch diff holding the rolled-back version of file A', () => {
    const hits = carriedFromRolledBack(rolledBack, { 'src/a.ts': 'aaa111', 'src/b.ts': 'bbb' });
    expect(hits).toHaveLength(1);
    const msg = carryMessage('br', hits);
    expect(msg).toContain('src/a.ts');
    expect(msg).toContain('Merge boot defer audio');
    expect(MQ_ADD_ROLLED_BACK_CARRY).toBe(83);
  });
  it('allows a branch touching only B, or A with different content', () => {
    expect(carriedFromRolledBack(rolledBack, { 'src/b.ts': 'bbb' })).toEqual([]);
    expect(carriedFromRolledBack(rolledBack, { 'src/a.ts': 'other' })).toEqual([]);
  });
  it('parses diff-tree raw lines and skips deletions', () => {
    const t = ':100644 100644 1111111 2222222 M\tsrc/a.ts\n:100644 000000 3333333 0000000 D\tsrc/gone.ts\n';
    expect(parseDiffTreeBlobs(t)).toEqual({ 'src/a.ts': '2222222' });
  });
});

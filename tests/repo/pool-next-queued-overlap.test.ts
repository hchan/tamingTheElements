import { describe, expect, it } from 'vitest';
import { annotateCandidates, blockerSummary, ideaPaths, overlapMarker, queuedBranches } from '../../tools/ci/pool-next-overlap';
import { readQueuedFiles } from '../../tools/ci/pool-next-queued';

const queued = new Map([['br-a', ['tools/ci/x.ts', 'docs/y.md']], ['br-b', ['src/z.ts']]]);

describe('pool:check --next queued overlap', () => {
  it('reads files from a files: line and a ## Files section', () => {
    expect(ideaPaths('---\nfiles: tools/ci/x.ts, tests/a.test.ts\n---\n')).toEqual(['tools/ci/x.ts', 'tests/a.test.ts']);
    expect(ideaPaths('# t\n\n## Files\n- `src/z.ts`\n- docs/q.md\n\n## Next\nfoo/bar.ts')).toEqual(['src/z.ts', 'docs/q.md']);
  });
  it('finds an overlap and names branch and file', () => {
    expect(overlapMarker(['docs/q.md', 'src/z.ts'], queued)).toBe('br-b:src/z.ts');
    expect(overlapMarker(['tools/ci/'], queued)).toBe('br-a:tools/ci/x.ts');
  });
  it('returns undefined without overlap or queue', () => {
    expect(overlapMarker(['tools/other.ts'], queued)).toBeUndefined();
    expect(overlapMarker(['tools/ci/x.ts'], new Map())).toBeUndefined();
  });
  it('annotates only overlapping candidate lines', () => {
    const r = annotateCandidates('candidate a [small]\ncandidate b [small]', (s) => (s === 'a' ? 'files: src/z.ts' : 'files: nope/n.ts'), queued);
    expect(r).toEqual({ text: 'candidate a [small] overlap=br-b:src/z.ts\ncandidate b [small]', overlaps: 1 });
  });
  it('counts blocker reasons', () => {
    expect(blockerSummary(['blocked-by', 'overlap', 'blocked-by', 'sim'])).toBe('blocked: blocked-by 2, overlap 1, sim 1');
    expect(blockerSummary([])).toBeUndefined();
  });
  it('skips branches already run and tolerates a missing queue', () => {
    expect(queuedBranches('a\tsubj\nb\tsubj\n', 'mq: a rc=0\n')).toEqual(['b']);
    expect(queuedBranches(undefined, undefined)).toEqual([]);
    expect(readQueuedFiles('.', '/nonexistent-dir-for-test').size).toBe(0);
  });
});

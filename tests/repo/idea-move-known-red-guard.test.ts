import { describe, expect, it } from 'vitest';
import { planMove } from '../../tools/ci/idea-move';
import { openKnownRedLinking, type KnownRedEntry } from '../../tools/ci/known-red';

const entry = (status: string, idea: string): KnownRedEntry => ({ file: 'tests/e2e/x.spec.ts', titleIncludes: 'x works', idea, status });
const files = { 'brainstorm/foo.md': '---\nstatus: idea\n---\n# foo\n' };

describe('idea:move known-red guard', () => {
  it('refuses a move to done while an open known-red record links the idea', () => {
    expect(() => planMove(files, 'foo', 'done', { knownRed: [entry('open', 'ideas/brainstorm/foo.md')] })).toThrow(/known-red\.json record tests\/e2e\/x\.spec\.ts/);
  });
  it('allows the move when the record is fixed, links another idea, or the target is not done', () => {
    expect(planMove(files, 'foo', 'done', { knownRed: [entry('fixed', 'ideas/brainstorm/foo.md')] }).to).toBe('done/foo.md');
    expect(planMove(files, 'foo', 'done', { knownRed: [entry('open', 'ideas/brainstorm/bar.md')] }).to).toBe('done/foo.md');
    expect(planMove(files, 'foo', 'in-progress', { knownRed: [entry('open', 'ideas/brainstorm/foo.md')] }).to).toBe('in-progress/foo.md');
  });
  it('openKnownRedLinking matches by slug only', () => {
    expect(openKnownRedLinking([entry('open', 'ideas/in-progress/foo.md')], 'foo')).toBeDefined();
    expect(openKnownRedLinking([entry('open', 'ideas/in-progress/foo-bar.md')], 'foo')).toBeUndefined();
  });
});

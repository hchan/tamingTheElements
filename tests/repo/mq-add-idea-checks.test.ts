import { describe, expect, it } from 'vitest';
import { IDEA_CHECK_TESTS, failingLine, ideaChecks, type IdeaCheckRunners } from '../../tools/ci/mq-add-idea-checks';

const ok = { status: 0, output: '' };
const mk = (lint = ok, vt = ok, calls: string[] = []): IdeaCheckRunners => ({
  lint: () => { calls.push('lint'); return lint; },
  vitest: (f) => { calls.push(`vitest ${f.join(' ')}`); return vt; },
});

describe('mq-add idea checks', () => {
  it('pins the three idea test files', () => {
    expect(IDEA_CHECK_TESTS.map((f) => f.split('/').pop())).toEqual(['ideas-queue.test.ts', 'ideas-done-added.test.ts', 'e2e-idea-paths.test.ts']);
  });
  it('refuses status: brainstorm inside brainstorm/ with the lint line', () => {
    const line = 'ideas/brainstorm/x.md: status "brainstorm" is not one of idea/planned/in-progress/done/epic';
    const msg = ideaChecks('b', ['ideas/brainstorm/x.md'], mk({ status: 1, output: line }));
    expect(msg).toContain('idea:lint failed');
    expect(msg).toContain(line);
  });
  it('refuses a done idea missing added:', () => {
    const line = 'FAIL tests/repo/ideas-done-added.test.ts > every done idea has added:';
    const msg = ideaChecks('b', ['ideas/done/y.md'], mk(ok, { status: 1, output: `noise\n${line}\n` }));
    expect(msg).toContain('idea test failed');
    expect(msg).toContain(line);
  });
  it('refuses an e2e spec citing an idea old path', () => {
    const line = 'AssertionError: tests/e2e/a.spec.ts cites ideas/in-progress/z.md';
    const msg = ideaChecks('b', ['tests/e2e/a.spec.ts'], mk(ok, { status: 1, output: line }));
    expect(msg).toContain(line);
  });
  it('passes a clean branch and runs the three tests in one vitest call', () => {
    const calls: string[] = [];
    expect(ideaChecks('b', ['ideas/brainstorm/x.md'], mk(ok, ok, calls))).toBeUndefined();
    expect(calls).toEqual(['lint', `vitest ${IDEA_CHECK_TESTS.join(' ')}`]);
  });
  it('skips when no changed path can affect ideas', () => {
    const calls: string[] = [];
    expect(ideaChecks('b', ['tools/ci/x.ts'], mk({ status: 1, output: 'x' }, ok, calls))).toBeUndefined();
    expect(calls).toEqual([]);
  });
  it('failingLine falls back to the first line', () => {
    expect(failingLine('a\nb')).toBe('a');
  });
});

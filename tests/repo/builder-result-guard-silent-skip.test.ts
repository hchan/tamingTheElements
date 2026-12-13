import { describe, expect, it } from 'vitest';
import { checkSrcTestsInBranch, srcTestsReaders } from '../../tools/ci/builder-result';

const ok = { ...srcTestsReaders, changed: () => ['src/x.ts'], durations: () => ({}) as ReturnType<typeof srcTestsReaders.durations> };

describe('checkSrcTestsInBranch skip warning', () => {
  it('warns once and returns [] when the durations file is torn', () => {
    const warns: string[] = [];
    const out = checkSrcTestsInBranch({ ...ok, durations: () => JSON.parse('{"specs":') as never }, (l) => warns.push(l));
    expect(out).toEqual([]);
    expect(warns).toEqual(['guard skipped: tools/ci/e2e-durations.json unreadable']);
  });
  it('warns once and returns [] when git diff fails', () => {
    const warns: string[] = [];
    const out = checkSrcTestsInBranch({ ...ok, changed: () => { throw new Error('no git'); } }, (l) => warns.push(l));
    expect(out).toEqual([]);
    expect(warns).toEqual(['guard skipped: git diff main...HEAD unreadable']);
  });
  it('is silent when both read fine', () => {
    const warns: string[] = [];
    expect(checkSrcTestsInBranch(ok, (l) => warns.push(l))).toEqual([]);
    expect(warns).toEqual([]);
  });
});

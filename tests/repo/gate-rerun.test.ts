import { describe, expect, it } from 'vitest';
import { MAX_RERUN_FILES, parseFailingFiles, rerunCandidates } from '../../tools/ci/gate-rerun';

const one = ' FAIL  tests/repo/a.test.ts > suite > case\nAssertionError\n FAIL  tests/repo/a.test.ts > suite > other\n';
const three = [1, 2, 3].map((i) => ` FAIL  tests/repo/f${String(i)}.test.ts > x`).join('\n');

describe('gate lone-red rerun decision', () => {
  it('parses distinct files, ignoring ANSI and project tags', () => {
    expect(parseFailingFiles(one)).toEqual(['tests/repo/a.test.ts']);
    expect(parseFailingFiles('\u001b[41m FAIL \u001b[49m  |repo| tests/repo/b.test.ts > t')).toEqual(['tests/repo/b.test.ts']);
    expect(parseFailingFiles(' FAIL  |repo| tests/repo/b.test.ts > t')).toEqual(['tests/repo/b.test.ts']);
  });
  it('reruns one or two failing files', () => {
    expect(rerunCandidates('test', 1, one, {})).toEqual(['tests/repo/a.test.ts']);
    expect(rerunCandidates('test', 1, `${one}\n FAIL  tests/repo/c.test.ts > y`, {})).toHaveLength(MAX_RERUN_FILES);
  });
  it('never reruns 3+ files, other steps, passes, kills, unparsable output or when disabled', () => {
    expect(rerunCandidates('test', 1, three, {})).toEqual([]);
    for (const s of ['lint', 'typecheck', 'build']) expect(rerunCandidates(s, 1, one, {})).toEqual([]);
    expect(rerunCandidates('test', 0, one, {})).toEqual([]);
    expect(rerunCandidates('test', 143, one, {})).toEqual([]);
    expect(rerunCandidates('test', 1, 'boom', {})).toEqual([]);
    expect(rerunCandidates('test', 1, one, { TTE_GATE_NO_RERUN: '1' })).toEqual([]);
  });
  it('never reruns an incomplete or crashed result', () => {
    for (const bad of ['Unhandled Error', 'Errors occurred while running tests', 'Worker exited unexpectedly', 'Error: worker crashed']) {
      expect(rerunCandidates('test', 1, `${one}\n${bad}`, {}), bad).toEqual([]);
    }
    expect(rerunCandidates('test', 1, `${one}\n Tests  5 failed | 10 passed (15)`, {})).toEqual([]);
    expect(rerunCandidates('test', 1, `${one}\n Tests  2 failed | 10 passed (12)`, {})).toEqual(['tests/repo/a.test.ts']);
  });
});

import { describe, expect, it } from 'vitest';
import { scoutBriefProblems, scoutBriefWarnings } from '../../tools/ci/scout-brief-check';

const adc = 'already-done-check: none\npool:check exit 0\n';
const withLine = `## arcade-tag-red-fix\nfiles: tests/e2e/a.spec.ts\ntouched-since: abc123 Fix a\n${adc}`;
const without = `## arcade-tag-red-fix\nfiles: tests/e2e/a.spec.ts\n${adc}`;
const nonRed = `## tidy-docs\nfiles: docs/x.md\n${adc}`;

describe('touched-since line on red-fix briefs', () => {
  it('accepts a red-fix brief with the line', () => {
    expect(scoutBriefWarnings(withLine)).toEqual([]);
  });
  it('warns on a red-fix brief without it, softly', () => {
    expect(scoutBriefWarnings(without)).toEqual([expect.stringContaining('arcade-tag-red-fix: red-fix brief has no touched-since')]);
    expect(scoutBriefProblems(without)).toEqual([]);
  });
  it('does not warn on a non-red brief', () => {
    expect(scoutBriefWarnings(nonRed)).toEqual([]);
  });
  it('detects a red-fix brief by spec path or fix-red slug', () => {
    expect(scoutBriefWarnings(`## some-thing\ngoal: fix tests/e2e/b.spec.ts\n${adc}`)).toHaveLength(1);
    expect(scoutBriefWarnings(`## fix-red-x\n${adc}`)).toHaveLength(1);
  });
});

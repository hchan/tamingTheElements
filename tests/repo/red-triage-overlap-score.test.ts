import { describe, expect, it } from 'vitest';
import { overlapScore, type Suspect } from '../../tools/ci/red-triage';

const sus = (...files: string[]): Suspect => ({ sha: 'abc1234', subject: 's', files });

describe('overlapScore', () => {
  it('exact path match gives 1', () => {
    expect(overlapScore(sus('src/a/file.ts'), ['src/a/file.ts'])).toBe(1);
  });
  it('a file.ts:12:3 failing entry matches file.ts', () => {
    expect(overlapScore(sus('src/a/file.ts'), ['src/a/file.ts:12:3'])).toBe(1);
    expect(overlapScore(sus('src/a/file.ts'), ['src/a/file.ts:12'])).toBe(1);
  });
  it('a stem match (test and its source) gives 1', () => {
    expect(overlapScore(sus('src/a/file.ts'), ['tests/a/file.test.ts:7'])).toBe(1);
  });
  it('no overlap gives 0', () => {
    expect(overlapScore(sus('src/a/other.ts'), ['tests/a/file.test.ts:7'])).toBe(0);
  });
  it('two matching files give 2', () => {
    expect(overlapScore(sus('src/a/file.ts', 'src/b/two.ts', 'src/c/none.ts'), ['tests/a/file.test.ts:1', 'src/b/two.ts'])).toBe(2);
  });
});

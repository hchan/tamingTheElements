import { describe, expect, it } from 'vitest';
import { scoutBriefWarnings } from '../../tools/ci/scout-brief-check';

const adc = 'already-done-check: none\npool:check exit 0\n';
const brief = (fields: string): string => `## a-b\n${fields}\n${adc}`;
const exists = (p: string): boolean => p === 'tools/old.ts';

describe('scout (new) file and test path warnings', () => {
  it('warns when a (new) file already exists, naming slug and path', () => {
    expect(scoutBriefWarnings(brief('files: tools/old.ts (new), tools/fresh.ts (new)'), exists)).toEqual([
      'WARN a-b: tools/old.ts is marked (new) but already exists',
    ]);
  });
  it('stays quiet for a (new) file that does not exist, or without exists', () => {
    expect(scoutBriefWarnings(brief('files: tools/fresh.ts (new)'), exists)).toEqual([]);
    expect(scoutBriefWarnings(brief('files: tools/old.ts (new)'))).toEqual([]);
  });
  it('ignores existing files not marked (new)', () => {
    expect(scoutBriefWarnings(brief('files: tools/old.ts'), exists)).toEqual([]);
  });
  it('warns for a test path no vitest project runs', () => {
    expect(scoutBriefWarnings(brief('test: tools/x.test.ts'))).toEqual([expect.stringMatching(/a-b: tools\/x\.test\.ts is outside/)]);
    expect(scoutBriefWarnings(brief('files: a.ts, tools/y.test.ts (new)'), exists)).toHaveLength(1);
  });
  it('does not warn for runnable test paths', () => {
    for (const p of ['tests/repo/x.test.ts', 'tests/lint/x.test.ts', 'tests/sim/x.test.ts', 'src/core/x.test.ts']) {
      expect(scoutBriefWarnings(brief(`test: ${p}`))).toEqual([]);
    }
  });
});

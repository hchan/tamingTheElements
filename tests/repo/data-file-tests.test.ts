import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { planBuilder } from '../../tools/ci/check-builder';
import { dataFileTests } from '../../tools/ci/data-file-tests';

const DUR = 'tools/ci/e2e-durations.json';

describe('data-file-tests selector (real tree)', () => {
  it('a changed durations file selects e2e-p0 and test-tiers', () => {
    const t = dataFileTests([DUR]);
    expect(t).toContain('tests/repo/e2e-p0.test.ts');
    expect(t).toContain('tests/repo/test-tiers.test.ts');
  });
  it('an unrelated JSON, or a non-data path, selects neither', () => {
    for (const p of ['tools/ci/no-such-data-file.json', 'src/game/app/foo.ts', 'package.json']) {
      const t = dataFileTests([p]);
      expect(t).not.toContain('tests/repo/e2e-p0.test.ts');
      expect(t).not.toContain('tests/repo/test-tiers.test.ts');
    }
  });
  it('check:builder is wired to the selector; a durations change is risky so it runs gate:fast (full repo project)', () => {
    expect(readFileSync('tools/ci/check-builder.ts', 'utf8')).toContain('dataFileTests(live)');
    expect(planBuilder([DUR], () => true).steps).toEqual([['gate:fast']]);
  });
});

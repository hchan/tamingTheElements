import { describe, expect, it } from 'vitest';
import { LINE_FILTER_EXIT, main, parseArgs } from '../../tools/ci/e2e-route';
import { SPEC_FILE } from '../../tools/ci/e2e-route-lanes';
import { missingLineSpecs, stripSpecLine } from '../../tools/ci/e2e-route-spec-line';

const REAL = 'tests/e2e/pause-menu.spec.ts:39';

describe('router spec :LINE suffix', () => {
  it('accepts a real spec with a line suffix and passes it through unchanged', () => {
    expect(parseArgs(['run', '--', REAL]).rest).toEqual([REAL]);
    expect(parseArgs(['run', `${REAL}:7`]).rest).toEqual([`${REAL}:7`]);
    expect(missingLineSpecs([REAL], process.cwd())).toEqual([]);
    expect(SPEC_FILE.test(REAL)).toBe(true);
  });
  it('strips the suffix only for file checks', () => {
    expect(stripSpecLine(REAL)).toBe('tests/e2e/pause-menu.spec.ts');
    expect(stripSpecLine('-g')).toBe('-g');
  });
  it('a missing file with a line suffix still fails with the line-filter exit', async () => {
    expect(missingLineSpecs(['tests/e2e/no-such.spec.ts:12'], process.cwd())).toEqual(['tests/e2e/no-such.spec.ts:12']);
    expect(await main(['run', '--', 'tests/e2e/no-such.spec.ts:12'], {}, process.cwd())).toBe(LINE_FILTER_EXIT);
  });
});

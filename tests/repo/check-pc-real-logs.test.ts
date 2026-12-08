import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { firstFailure } from '../../tools/ci/check-pc';

/**
 * Fixtures are REAL tsc / eslint / vitest output captured locally from one deliberately broken test file
 * (tests/fixtures/check-pc, paths normalised to /work/repo), standing in for the PC log until the live PC run
 * (ideas/brainstorm/check-pc-live-run-and-brief-switch.md) can happen.
 */
const log = (n: string): string => readFileSync(`tests/fixtures/check-pc/${n}.log`, 'utf8');

describe('check:pc firstFailure on real tool output', () => {
  it('parses a real tsc error', () => {
    expect(firstFailure(log('tsc'))).toBe('tests/repo/zz-bad.test.ts:2');
  });
  it('parses a real eslint stylish error (absolute path header)', () => {
    expect(firstFailure(log('eslint'))).toBe('/work/repo/tests/repo/zz-bad.test.ts:5');
  });
  it('parses a real vitest failure with file:line', () => {
    expect(firstFailure(log('vitest'))).toBe('tests/repo/zz-bad.test.ts:4');
  });
  it('reports the first failure when all three logs are concatenated in job order', () => {
    expect(firstFailure(`${log('tsc')}\n${log('eslint')}\n${log('vitest')}`)).toBe('tests/repo/zz-bad.test.ts:2');
    expect(firstFailure(`${log('eslint')}\n${log('vitest')}`)).toBe('/work/repo/tests/repo/zz-bad.test.ts:5');
  });
  it('returns null for a clean log', () => {
    expect(firstFailure(' Test Files  1 passed (1)\n')).toBeNull();
  });
});

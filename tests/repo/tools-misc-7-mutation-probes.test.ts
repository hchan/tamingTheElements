// Cases added after a mutation probe (mutation-probe-tools-misc-7-1216) showed the sibling tests of these tools/ci helpers stayed green under a flipped condition or constant.
import { describe, expect, it } from 'vitest';
import { rejectUnknownFlags } from '../../tools/ci/flag-arg';
import { parseE2ePort } from '../../tools/ci/e2e-port';

describe('rejectUnknownFlags edges', () => {
  it('rejects an empty `--name=` value', () => {
    expect(rejectUnknownFlags(['--base='], [], ['--base'])).toBe('--base needs a value');
    expect(rejectUnknownFlags(['--base=x'], [], ['--base'])).toBeUndefined();
  });
  it('rejects an empty-string value after a valued flag', () => {
    expect(rejectUnknownFlags(['--base', ''], [], ['--base'])).toBe('--base needs a value');
  });
  it('skips a bare `--` separator', () => {
    expect(rejectUnknownFlags(['--', '--go'], ['--go'])).toBeUndefined();
    expect(rejectUnknownFlags(['--'], [])).toBeUndefined();
  });
});

describe('parseE2ePort edges', () => {
  it('rejects 1023 and accepts 1024', () => {
    expect(() => parseE2ePort('1023')).toThrow(/E2E_PORT/);
    expect(parseE2ePort('1024')).toBe(1024);
  });
});

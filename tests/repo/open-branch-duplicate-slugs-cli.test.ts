import { describe, expect, it } from 'vitest';
import { parseArgs, runCli } from '../../tools/ci/open-branch-duplicate-slugs';

describe('open-branch-duplicate-slugs CLI', () => {
  it('parseArgs accepts no args and rejects unknown flags', () => {
    expect(parseArgs([])).toEqual({ ok: true });
    expect(parseArgs(['--bogus'])).toEqual({ ok: false, bad: '--bogus' });
  });

  it('runCli exits 2 with a one-line usage on an unknown flag', () => {
    const err: string[] = [];
    const code = runCli(['--bogus'], () => '', () => undefined, (s) => err.push(s));
    expect(code).toBe(2);
    expect(err).toHaveLength(1);
    expect(err[0]).toContain('usage');
  });

  it('runCli exits 3 with one line (no stack) when git fails', () => {
    const err: string[] = [];
    const code = runCli([], () => { throw new Error('git for-each-ref failed'); }, () => undefined, (s) => err.push(s));
    expect(code).toBe(3);
    expect(err).toEqual(['open-branch-duplicate-slugs: git for-each-ref failed']);
  });

  it('runCli exits 0 on an empty repo', () => {
    expect(runCli([], () => '', () => undefined, () => undefined)).toBe(0);
  });
});

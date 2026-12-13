// check-scripts-unknown-flags: the builder check scripts reject typo flags and a valueless --base (exit 2 with usage).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { rejectUnknownFlags, usageExit } from '../../tools/ci/flag-arg';
import { main as cleanTreeMain } from '../../tools/ci/clean-tree-test';
import { main as builderMain } from '../../tools/ci/check-builder';
import { main as pcMain } from '../../tools/ci/check-pc';
import { checkBaseArgs } from '../../tools/ci/base-check';
import { quickArgsError } from '../../tools/ci/check-quick';

const BOOL = ['--fix', '--force'];
const VALUED = ['--base'];

describe('rejectUnknownFlags', () => {
  it('accepts empty argv, known bools, and --base with a value in both spellings', () => {
    expect(rejectUnknownFlags([], BOOL, VALUED)).toBeUndefined();
    expect(rejectUnknownFlags(['--fix', '--force'], BOOL, VALUED)).toBeUndefined();
    expect(rejectUnknownFlags(['--base', 'origin/main'], BOOL, VALUED)).toBeUndefined();
    expect(rejectUnknownFlags(['--base=main', '--'], BOOL, VALUED)).toBeUndefined();
  });
  it('rejects unknown flags and stray positionals', () => {
    expect(rejectUnknownFlags(['--bogus'], BOOL, VALUED)).toMatch(/unknown flag --bogus/);
    expect(rejectUnknownFlags(['--fix', 'x'], BOOL, VALUED)).toMatch(/unexpected argument x/);
  });
  it('rejects --base with no value (trailing, empty, or followed by a flag)', () => {
    expect(rejectUnknownFlags(['--base'], BOOL, VALUED)).toMatch(/--base needs a value/);
    expect(rejectUnknownFlags(['--base', '--fix'], BOOL, VALUED)).toMatch(/--base needs a value/);
    expect(rejectUnknownFlags(['--base='], BOOL, VALUED)).toMatch(/--base needs a value/);
    expect(rejectUnknownFlags(['--base', ''], BOOL, VALUED)).toMatch(/--base needs a value/);
  });
});

describe('script entry points', () => {
  afterEach(() => vi.restoreAllMocks());
  const quiet = (): void => { vi.spyOn(console, 'error').mockImplementation(() => undefined); };

  it('usageExit prints usage and returns 2', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(usageExit(['--bogus'], 'usage: x [--fix]', ['--fix'])).toBe(2);
    expect(String(err.mock.calls[0]?.[0])).toMatch(/usage: x/);
    expect(usageExit(['--fix'], 'x', ['--fix'])).toBeUndefined();
  });
  it('clean-tree-test main rejects --bogus and a valueless --base', () => {
    quiet();
    expect(cleanTreeMain(['--bogus'])).toBe(2);
    expect(cleanTreeMain(['--base'])).toBe(2);
  });
  it('check-builder main rejects --bogus and a valueless --base before running anything', async () => {
    quiet();
    expect(await builderMain(['--bogus'])).toBe(2);
    expect(await builderMain(['--base'])).toBe(2);
  });
  it('check-pc main rejects --bogus', async () => {
    quiet();
    expect(await pcMain(['--bogus'])).toBe(2);
  });
  it('base-check accepts --fix only; check-quick takes no flags', () => {
    expect(checkBaseArgs([])).toBeUndefined();
    expect(checkBaseArgs(['--fix'])).toBeUndefined();
    expect(checkBaseArgs(['--bogus'])).toMatch(/unknown flag/);
    expect(quickArgsError([])).toBeUndefined();
    expect(quickArgsError(['--fix'])).toMatch(/unknown flag/);
  });
});

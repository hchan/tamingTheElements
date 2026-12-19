import { describe, expect, it } from 'vitest';
import { flagValue, intFlagValue, rejectUnknownFlags } from '../../tools/ci/flag-arg';

describe('flag-arg mutation audit', () => {
  it('flagValue handles space, equals, missing, trailing and flag-like next token', () => {
    expect(flagValue(['--n', '5'], '--n')).toBe('5');
    expect(flagValue(['--n=7'], '--n')).toBe('7');
    expect(flagValue(['--n='], '--n')).toBe('');
    expect(flagValue(['--n'], '--n')).toBeUndefined();
    expect(flagValue(['--n', '--m'], '--n')).toBeUndefined();
    expect(flagValue(['--n', '-3'], '--n')).toBe('-3');
    expect(flagValue(['--nn=1'], '--n')).toBeUndefined();
    expect(flagValue([], '--n')).toBeUndefined();
  });

  it('intFlagValue accepts only plain digits', () => {
    expect(intFlagValue(['--n', '12'], '--n')).toBe(12);
    expect(intFlagValue(['--n', '0'], '--n')).toBe(0);
    for (const bad of ['1e1', '0x10', ' 5', '', '5 ', '-1', '1.5']) expect(intFlagValue([`--n=${bad}`], '--n')).toBeNaN();
    expect(intFlagValue([], '--n')).toBeNaN();
  });

  it('rejectUnknownFlags messages', () => {
    expect(rejectUnknownFlags(['--', '--a', '--b', 'v', '--c=1'], ['--a'], ['--b', '--c'])).toBeUndefined();
    expect(rejectUnknownFlags(['--zz'], ['--a'])).toBe('unknown flag --zz');
    expect(rejectUnknownFlags(['stray'], ['--a'])).toBe('unexpected argument stray');
    expect(rejectUnknownFlags(['--b'], [], ['--b'])).toBe('--b needs a value');
    expect(rejectUnknownFlags(['--b='], [], ['--b'])).toBe('--b needs a value');
    expect(rejectUnknownFlags(['--b', ''], [], ['--b'])).toBe('--b needs a value');
    expect(rejectUnknownFlags(['--b', '--a'], ['--a'], ['--b'])).toBe('--b needs a value');
    expect(rejectUnknownFlags(['--b', 'v', 'extra'], [], ['--b'])).toBe('unexpected argument extra');
  });
});

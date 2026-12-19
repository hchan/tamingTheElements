import { describe, expect, it } from 'vitest';
import { parseCheckOnlyArgs, parseNoArgs } from '../../tools/assets/bake-rig-args';

describe('bake-rig-args audit (1218bg)', () => {
  it('no args means check false; only a literal --check turns it on', () => {
    expect(parseCheckOnlyArgs([])).toEqual({ check: false });
    expect(parseCheckOnlyArgs(['--check'])).toEqual({ check: true });
  });
  it('typos, extra args and other flags are rejected', () => {
    for (const bad of [['--chek'], ['check'], ['--check='], [''], ['--check', '--check'], ['--check', 'x'], ['x', '--check'], ['-h']]) {
      expect(parseCheckOnlyArgs(bad), bad.join(' ')).toBeNull();
    }
  });
  it('parseNoArgs: none runs, a lone --help or -h helps', () => {
    expect(parseNoArgs([])).toBe('run');
    expect(parseNoArgs(['--help'])).toBe('help');
    expect(parseNoArgs(['-h'])).toBe('help');
  });
  it('parseNoArgs rejects everything else', () => {
    for (const bad of [['--check'], ['--help', '-h'], ['-h', 'x'], ['help'], ['--HELP'], ['']]) {
      expect(parseNoArgs(bad), bad.join(' ')).toBeNull();
    }
  });
});

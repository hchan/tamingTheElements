import { isAbsolute, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseBakeStagedArgs } from '../../tools/assets/bake-staged';

describe('parseBakeStagedArgs', () => {
  it('returns null unless exactly two positionals', () => {
    expect(parseBakeStagedArgs([])).toBeNull();
    expect(parseBakeStagedArgs(['a'])).toBeNull();
    expect(parseBakeStagedArgs(['a', 'b', 'c'])).toBeNull();
    expect(parseBakeStagedArgs(['--check'])).toBeNull();
  });

  it('resolves absolute paths and defaults check to false', () => {
    const r = parseBakeStagedArgs(['a', 'b']);
    expect(r).toEqual({ rigsDir: resolve('a'), sheetsDir: resolve('b'), check: false });
  });

  it('sets check with --check in any position', () => {
    const r = parseBakeStagedArgs(['a', 'b', '--check']);
    expect(r?.check).toBe(true);
    expect(isAbsolute(r?.rigsDir ?? '')).toBe(true);
    expect(isAbsolute(r?.sheetsDir ?? '')).toBe(true);
    expect(parseBakeStagedArgs(['--check', 'a', 'b'])?.check).toBe(true);
  });

  it('importing the module does not exit', () => {
    expect(typeof parseBakeStagedArgs).toBe('function');
  });
});

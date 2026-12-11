import { describe, expect, it } from 'vitest';
import { parseCheckOnlyArgs } from '../../tools/assets/bake-rig-args';
import { parseBakeStagedArgs } from '../../tools/assets/bake-staged';

describe('asset CLI arg parsing rejects unknown flags', () => {
  it('parseCheckOnlyArgs accepts only --check', () => {
    expect(parseCheckOnlyArgs([])).toEqual({ check: false });
    expect(parseCheckOnlyArgs(['--check'])).toEqual({ check: true });
    for (const bad of [['--chek'], ['-check'], ['--check=1'], ['extra'], ['--check', '--check'], ['--check', 'x']]) {
      expect(parseCheckOnlyArgs(bad)).toBeNull();
    }
  });

  it('parseBakeStagedArgs rejects unknown flags but still takes --check', () => {
    expect(parseBakeStagedArgs(['a', 'b', '--bogus'])).toBeNull();
    expect(parseBakeStagedArgs(['a', 'b', '--chek'])).toBeNull();
    expect(parseBakeStagedArgs(['a', 'b', '-x'])).toBeNull();
    expect(parseBakeStagedArgs(['a', 'b', '--check'])?.check).toBe(true);
    expect(parseBakeStagedArgs(['a', 'b'])?.check).toBe(false);
  });
});

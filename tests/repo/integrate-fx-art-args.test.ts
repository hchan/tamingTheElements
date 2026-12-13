import { describe, expect, it } from 'vitest';
import { parseIntegrateArgs } from '../../tools/assets/integrate-roster24-fx-art';

describe('integrate-roster24-fx-art argument parsing', () => {
  it('accepts <hero> [srcDir] [--check]', () => {
    expect(parseIntegrateArgs(['nykra'])).toEqual({ hero: 'nykra', srcDir: undefined, check: false });
    expect(parseIntegrateArgs(['nykra', '--check'])).toEqual({ hero: 'nykra', srcDir: undefined, check: true });
    expect(parseIntegrateArgs(['nykra', 'a', '--check'])).toEqual({ hero: 'nykra', srcDir: 'a', check: true });
    expect(parseIntegrateArgs(['nykra', 'a'])).toEqual({ hero: 'nykra', srcDir: 'a', check: false });
  });
  it('rejects typos, unknown flags, extra positionals and repeats', () => {
    for (const argv of [[], ['nykra', '--chek'], ['nykra', '--check=1'], ['nykra', '--dry-run'], ['nykra', 'a', 'b'], ['nykra', '--check', '--check'], ['--check']]) {
      expect(parseIntegrateArgs(argv), argv.join(' ')).toBeNull();
    }
  });
});

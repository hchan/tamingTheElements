import { describe, expect, it } from 'vitest';
import { parseArgs } from '../../tools/ci/flake-hunt';

describe('flake-hunt parseArgs', () => {
  it('rejects unknown arguments', () => {
    expect(() => parseArgs(['--budget', '30'])).toThrow(/Unknown argument: --budget/);
    expect(() => parseArgs(['stray'])).toThrow(/Unknown argument: stray/);
  });
  it('accepts --flag=value', () => {
    expect(parseArgs(['--repeat=3'])).toEqual({ budget: 60, repeat: 3, dry: false });
  });
  it('parses the documented flags', () => {
    expect(parseArgs(['--dry-run', '--budget-min', '10'])).toEqual({ budget: 10, repeat: 5, dry: true });
  });
  it('rejects bad values', () => {
    expect(() => parseArgs(['--repeat', '0'])).toThrow(/positive/);
    expect(() => parseArgs(['--budget-min'])).toThrow(/positive/);
  });
  it('rejects non-decimal spellings', () => {
    expect(() => parseArgs(['--budget-min', 'Infinity'])).toThrow(/positive/);
    expect(() => parseArgs(['--budget-min', '0x10'])).toThrow(/positive/);
    expect(() => parseArgs(['--repeat', '1e1'])).toThrow(/positive/);
  });
});

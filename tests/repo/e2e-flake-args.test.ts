import { describe, expect, it } from 'vitest';
import { parseArgs } from '../../tools/ci/e2e-flake';

describe('e2e-flake parseArgs', () => {
  it('rejects --summary-json followed by a flag', () => {
    expect(() => parseArgs(['--summary-json', '--repeat', '3'])).toThrow(/--summary-json needs a file/);
    expect(() => parseArgs(['--summary-json'])).toThrow(/--summary-json needs a file/);
  });
  it('rejects --repeat without a positive integer', () => {
    expect(() => parseArgs(['--repeat', '--summary-json'])).toThrow(/--repeat needs/);
    expect(() => parseArgs(['--repeat', '0'])).toThrow(/--repeat needs/);
  });
  it('parses repeat, summary file and pass-through specs', () => {
    expect(parseArgs(['--repeat', '3', '--summary-json', 'o.json', 'a.spec.ts'])).toEqual({ repeat: 3, summaryJson: 'o.json', pass: ['a.spec.ts'] });
    expect(parseArgs(['a.spec.ts'])).toEqual({ repeat: 5, summaryJson: undefined, pass: ['a.spec.ts'] });
  });
  it('rejects non-digit --repeat values', () => {
    for (const v of ['1e3', '0x10', ' 3', '1.5']) expect(() => parseArgs(['--repeat', v])).toThrow(/--repeat needs a positive integer/);
    expect(() => parseArgs(['--repeat=1e3'])).toThrow(/--repeat needs a positive integer/);
  });
  it('accepts --repeat=N and keeps it out of pass', () => {
    expect(parseArgs(['--repeat=4', 'a.spec.ts'])).toEqual({ repeat: 4, summaryJson: undefined, pass: ['a.spec.ts'] });
  });
});

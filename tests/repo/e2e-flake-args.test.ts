import { describe, expect, it } from 'vitest';
import { noReportLine, parseArgs } from '../../tools/ci/e2e-flake';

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
  it('passes unknown and playwright flags through for playwright to judge', () => {
    expect(parseArgs(['--grep', 'x', '--bogus', 'a.spec.ts']).pass).toEqual(['--grep', 'x', '--bogus', 'a.spec.ts']);
  });
  it('formats a no-report failure as one line with the playwright status', () => {
    const line = noReportLine('no JSON report produced (x)', { status: 1, signal: null });
    expect(line).toContain('status 1');
    expect(line).not.toContain('\n');
    expect(line).not.toMatch(/\bat \S+:\d+/);
  });
  it('includes the first 200 chars of stdout in the no-report line', () => {
    const out = `HEAD${'x'.repeat(300)}\nTAIL`;
    const line = noReportLine('no JSON report produced (x)', { status: 0, signal: null, stdout: out });
    expect(line).toContain('stdout head: "HEADxxx');
    expect(line).not.toContain('TAIL');
    expect(line).not.toContain('\n');
  });
  it('accepts --repeat=N and keeps it out of pass', () => {
    expect(parseArgs(['--repeat=4', 'a.spec.ts'])).toEqual({ repeat: 4, summaryJson: undefined, pass: ['a.spec.ts'] });
  });
});

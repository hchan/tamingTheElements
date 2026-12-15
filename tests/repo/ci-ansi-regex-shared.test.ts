import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The ANSI colour-code regex lives once, in tools/ci/e2e-report.ts (stripAnsi); no module re-declares it.
const DIR = join(__dirname, '..', '..', 'tools', 'ci');
const ESC_LITERAL = /\\u001b\\\[/i;

describe('ci ANSI regex is defined once', () => {
  it('no tools/ci file spells the ESC byte regex except through e2e-report', () => {
    const offenders = readdirSync(DIR)
      .filter((f) => f.endsWith('.ts'))
      .filter((f) => ESC_LITERAL.test(readFileSync(join(DIR, f), 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('no tools/ci file disables no-control-regex for ANSI', () => {
    const offenders = readdirSync(DIR)
      .filter((f) => f.endsWith('.ts'))
      .filter((f) => /eslint-disable[^\n]*no-control-regex/.test(readFileSync(join(DIR, f), 'utf8')));
    expect(offenders).toEqual([]);
  });
});

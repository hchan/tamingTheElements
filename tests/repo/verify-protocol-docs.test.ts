import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildPrompt } from '../../tools/ci/nightly-fix-logic';

describe('verify protocol for e2e reds', () => {
  it('docs/TESTING.md has the "Verifying a red e2e fix" section with its key steps', () => {
    const doc = readFileSync(resolve(__dirname, '../../docs/TESTING.md'), 'utf8');
    expect(doc).toMatch(/^## Verifying a red e2e fix$/m);
    for (const s of ['--repeat-each=5', '3 of 3', 'Cap 3 rounds', 'e2e ran on:']) expect(doc).toContain(s);
  });
  it('the nightly fix prompt carries the root-cause and no-sleep line', () => {
    const p = buildPrompt({ file: 'a.spec.ts', title: 't', message: 'm', tracePath: '' }, 1, '');
    expect(p).toContain('Verifying a red e2e fix');
    expect(p).toContain('one-line root cause');
    expect(p).toContain('no waitForTimeout');
  });
});

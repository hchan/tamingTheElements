import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { capProcLines, MAX_PROC_LINE } from '../../tools/ci/pgrep-capped';

describe('pgrep-capped', () => {
  it('cuts a 31 KB vitest command line to pid plus 120 characters', () => {
    const long = `4242 node vitest run ${'tests/repo/some-test-path.test.ts '.repeat(900)}`;
    const out = capProcLines(`${long}\n77 sh short`);
    const [a, b] = out.split('\n');
    expect(a).toBe(`4242 ${long.slice(5, 5 + MAX_PROC_LINE)}...`);
    expect(out.length).toBeLessThan(200);
    expect(b).toBe('77 sh short');
  });

  it('the docs use the capped helper for the merge-queue process list', () => {
    const doc = readFileSync(join(__dirname, '..', '..', 'docs', 'OPTIMISTIC-CI.md'), 'utf8');
    expect(doc).toContain('tools/ci/pgrep-capped.ts merge-queue');
    expect(doc).not.toContain('pgrep -fl merge-queue');
  });
});

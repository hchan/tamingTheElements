import { describe, expect, it } from 'vitest';
import { failingRule } from '../../tools/ci/nightly-push';

describe('failingRule', () => {
  it('names a lint rule with the file line printed above it', () => {
    expect(failingRule(['  12:3  warning  x', 'src/a/b.ts', '  4:5  error  Unexpected thing  no-console'])).toBe('4:5  error  Unexpected thing  no-console in src/a/b.ts');
  });
  it('names a lint rule without a file line above it', () => {
    expect(failingRule(['some output', '  4:5  error  bad  @typescript-eslint/no-unused-vars'])).toBe('4:5  error  bad  @typescript-eslint/no-unused-vars');
  });
  it('falls back to the first FAIL or error line', () => {
    expect(failingRule(['ok', ' FAIL tests/x.test.ts', 'last'])).toBe('FAIL tests/x.test.ts');
    expect(failingRule(['ok', 'Error: boom', 'last'])).toBe('Error: boom');
  });
  it('falls back to the last line when nothing matches, and to "no output" when empty', () => {
    expect(failingRule(['one', ' two '])).toBe('two');
    expect(failingRule([])).toBe('no output');
  });
  it('caps the text at 220 characters', () => {
    expect(failingRule([`FAIL ${'x'.repeat(400)}`])).toHaveLength(220);
  });
});

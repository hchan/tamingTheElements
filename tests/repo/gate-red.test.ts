import { describe, expect, it } from 'vitest';
import { parseRedFiles, redBlock } from '../../tools/ci/gate-red';

const OUT = [
  ' ❯ tests/repo/a.test.ts (3 tests | 1 failed) 12ms',
  ' ✓ tests/repo/ok.test.ts (2 tests) 3ms',
  ' ❯ tests/repo/clean.test.ts (2 tests) 3ms',
  ' FAIL  tests/repo/a.test.ts > thing > works',
  'AssertionError: expected 1 to be 2',
  ' FAIL  |dom| tests/dom/b.test.ts > other',
  ' FAIL  [dom] tests/dom/c.test.ts > x',
].join('\n');

describe('gate red list', () => {
  it('names failing test files once, in first-seen order', () => {
    expect(parseRedFiles(OUT)).toEqual(['tests/repo/a.test.ts', 'tests/dom/b.test.ts', 'tests/dom/c.test.ts']);
  });
  it('is empty for a clean log', () => {
    expect(parseRedFiles(' ✓ tests/x.test.ts (1 test)')).toEqual([]);
    expect(redBlock([{ name: 'test', out: 'all good' }])).toBe('');
  });
  it('prints a RED block that precedes nothing else and caps long lists', () => {
    expect(redBlock([{ name: 'test', out: OUT }])).toBe('RED:\n  tests/repo/a.test.ts\n  tests/dom/b.test.ts\n  tests/dom/c.test.ts\n');
    const many = Array.from({ length: 4 }, (_, i) => ` FAIL  tests/f${String(i)}.test.ts > t`).join('\n');
    expect(redBlock([{ name: 'test', out: many }], 2)).toBe('RED:\n  tests/f0.test.ts\n  tests/f1.test.ts\n  ... and 2 more\n');
  });
});

import { describe, expect, it } from 'vitest';
import { failingTests, formatFailing } from '../../tools/ci/gate-failing-tests';

const esc = String.fromCharCode(27);

describe('failingTests (more)', () => {
  it('parses every project token form before the file', () => {
    const log = [
      ' FAIL  [dom] tests/dom/a.test.ts > one',
      ' FAIL  dom tests/dom/b.test.ts > two',
      ' FAIL  |my-proj:x| tests/dom/c.test.ts > three',
      ' FAIL  [my-proj:x] tests/dom/d.test.ts > four',
      ' FAIL  my-proj:x tests/dom/e.test.ts > five',
    ].join('\n');
    expect(failingTests(log)).toEqual([
      { file: 'tests/dom/a.test.ts', title: 'one' },
      { file: 'tests/dom/b.test.ts', title: 'two' },
      { file: 'tests/dom/c.test.ts', title: 'three' },
      { file: 'tests/dom/d.test.ts', title: 'four' },
      { file: 'tests/dom/e.test.ts', title: 'five' },
    ]);
  });
  it('accepts js, mjs, cjs, jsx and tsx test files', () => {
    const files = ['a.test.js', 'b.test.mjs', 'c.test.cjs', 'd.test.jsx', 'e.test.tsx', 'f.test.mts'];
    const log = files.map((f) => ` FAIL  tests/${f}`).join('\n');
    expect(failingTests(log).map((f) => f.file)).toEqual(files.map((f) => `tests/${f}`));
  });
  it('ignores a FAIL line whose file has no code extension', () => {
    expect(failingTests(' FAIL  tests/readme.md > x')).toEqual([]);
  });
  it('keeps one entry per title for the same file', () => {
    const log = ' FAIL  tests/a.test.ts > one\n FAIL  tests/a.test.ts > two\n FAIL  tests/a.test.ts\n FAIL  tests/a.test.ts > one';
    expect(failingTests(log)).toEqual([
      { file: 'tests/a.test.ts', title: 'one' },
      { file: 'tests/a.test.ts', title: 'two' },
      { file: 'tests/a.test.ts' },
    ]);
  });
  it('trims trailing whitespace from the title and treats an empty title as none', () => {
    expect(failingTests(' FAIL  tests/a.test.ts > sim > t   \n')).toEqual([{ file: 'tests/a.test.ts', title: 'sim > t' }]);
    expect(failingTests(' FAIL  tests/a.test.ts >  \n')).toEqual([{ file: 'tests/a.test.ts' }]);
    expect(failingTests(' FAIL  tests/b.test.ts   \n')).toEqual([{ file: 'tests/b.test.ts' }]);
  });
  it('strips multi-parameter ANSI codes', () => {
    const log = `${esc}[1;31m FAIL ${esc}[0m tests/x.test.ts > t\n`;
    expect(failingTests(log)).toEqual([{ file: 'tests/x.test.ts', title: 't' }]);
  });
  it('formats titled entries as file > title', () => {
    expect(formatFailing([{ file: 'f.ts', title: 'a > b' }, { file: 'g.ts' }])).toEqual(['f.ts > a > b', 'g.ts']);
  });
  it('keeps the first MAX_FAILING in log order', () => {
    const log = Array.from({ length: 12 }, (_, i) => ` FAIL  tests/f${String(i)}.test.ts`).join('\n');
    const got = failingTests(log).map((f) => f.file);
    expect(got[0]).toBe('tests/f0.test.ts');
    expect(got[9]).toBe('tests/f9.test.ts');
  });
});

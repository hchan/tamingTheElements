import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findExisting } from '../../tools/ci/scout-to-ideas';
import { vitestSummary } from '../../tools/ci/vitest-teardown-hang';

const SCRATCH = resolve(__dirname, '../../.scratch');

describe('findExisting', () => {
  let dir = '';
  beforeAll(() => {
    mkdirSync(SCRATCH, { recursive: true });
    dir = mkdtempSync(join(SCRATCH, 'find-existing-'));
    for (const [folder, slug] of [['brainstorm', 'in-brain'], ['in-progress', 'in-prog'], ['done', 'in-done']] as const) {
      mkdirSync(join(dir, folder), { recursive: true });
      writeFileSync(join(dir, folder, `${slug}.md`), '# x\n');
    }
    writeFileSync(join(dir, 'README.md'), 'not a folder\n');
  });
  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('finds an idea in brainstorm, in-progress and done', () => {
    expect(findExisting('in-brain', dir)).toBe(join(dir, 'brainstorm', 'in-brain.md'));
    expect(findExisting('in-prog', dir)).toBe(join(dir, 'in-progress', 'in-prog.md'));
    expect(findExisting('in-done', dir)).toBe(join(dir, 'done', 'in-done.md'));
  });

  it('returns undefined for a miss and ignores plain files at the top level', () => {
    expect(findExisting('nope', dir)).toBeUndefined();
    expect(findExisting('README', dir)).toBeUndefined();
  });
});

describe('vitestSummary', () => {
  const passed = ' Test Files  3 passed (3)\n      Tests  10 passed (10)\n';
  it('is none without a Test Files line', () => {
    expect(vitestSummary('')).toBe('none');
    expect(vitestSummary(' RUN  v3\n ✓ a.test.ts\n')).toBe('none');
  });
  it('is passed when files and tests all passed', () => {
    expect(vitestSummary(passed)).toBe('passed');
  });
  it('is failed on failed files, failed tests or an errors line', () => {
    expect(vitestSummary(' Test Files  1 failed | 2 passed (3)\n      Tests  10 passed (10)\n')).toBe('failed');
    expect(vitestSummary(' Test Files  3 passed (3)\n      Tests  1 failed | 9 passed (10)\n')).toBe('failed');
    expect(vitestSummary(`${passed}     Errors  1 error\n`)).toBe('failed');
  });
  it('is failed when the Tests line is missing', () => {
    expect(vitestSummary(' Test Files  3 passed (3)\n')).toBe('failed');
  });
  it('strips ANSI colour codes', () => {
    const esc = '\u001b';
    const coloured = ` ${esc}[2mTest Files${esc}[22m  ${esc}[1m${esc}[32m3 passed${esc}[39m${esc}[22m (3)\n      ${esc}[2mTests${esc}[22m  ${esc}[1m${esc}[32m10 passed${esc}[39m${esc}[22m (10)\n`;
    expect(vitestSummary(coloured)).toBe('passed');
    expect(vitestSummary(coloured.replace('32m10 passed', '31m1 failed | 9 passed'))).toBe('failed');
  });
});

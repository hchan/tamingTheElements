import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { collectOwedRuns, formatOwedRuns, parseOwedRuns } from '../../tools/ci/e2e-owed-runs';

describe('parseOwedRuns (more)', () => {
  it('matches the word owed case-insensitively but not as a substring', () => {
    const cmd = '`corepack pnpm e2e -- tests/e2e/a.spec.ts`';
    expect(parseOwedRuns('x', `unowed ${cmd}`)).toEqual([]);
    expect(parseOwedRuns('x', `OWED ${cmd}`)).toHaveLength(1);
  });
  it('an owed slug is enough even when the body never says owed', () => {
    expect(parseOwedRuns('screenshots-owed', '`corepack pnpm e2e -- tests/e2e/a.spec.ts`')).toHaveLength(1);
  });
  it('stops the trailing flags at the end of the line', () => {
    const body = 'owed\ncorepack pnpm e2e -- tests/e2e/a.spec.ts --repeat-each 3\nmore prose here';
    expect(parseOwedRuns('x', body)).toEqual([
      { slug: 'x', command: 'corepack pnpm e2e -- tests/e2e/a.spec.ts --repeat-each 3', spec: 'tests/e2e/a.spec.ts' },
    ]);
  });
  it('trims trailing whitespace from the command', () => {
    expect(parseOwedRuns('x', 'owed `corepack pnpm e2e -- tests/e2e/a.spec.ts  `')[0]?.command).toBe('corepack pnpm e2e -- tests/e2e/a.spec.ts');
  });
  it('keeps the same spec with different flags as separate rows', () => {
    const body = 'owed `corepack pnpm e2e -- a.spec.ts` and `corepack pnpm e2e -- a.spec.ts --grep x`';
    expect(parseOwedRuns('x', body).map((r) => r.command)).toEqual(['corepack pnpm e2e -- a.spec.ts', 'corepack pnpm e2e -- a.spec.ts --grep x']);
  });
});

describe('collectOwedRuns', () => {
  const scratch = resolve(import.meta.dirname, '../../.scratch');
  let root = '';
  afterEach(() => {
    if (root) rmSync(root, { recursive: true, force: true });
    root = '';
  });
  it('reads brainstorm and in-progress, sorted, md only, never done', () => {
    mkdirSync(scratch, { recursive: true });
    root = mkdtempSync(join(scratch, 'owed-runs-'));
    const body = (spec: string): string => `owed \`corepack pnpm e2e -- ${spec}\``;
    for (const d of ['brainstorm', 'in-progress', 'done']) mkdirSync(join(root, 'ideas', d), { recursive: true });
    writeFileSync(join(root, 'ideas/brainstorm/b.md'), body('b.spec.ts'));
    writeFileSync(join(root, 'ideas/brainstorm/a.md'), body('a.spec.ts'));
    writeFileSync(join(root, 'ideas/brainstorm/c.txt'), body('c.spec.ts'));
    writeFileSync(join(root, 'ideas/in-progress/p.md'), body('p.spec.ts'));
    writeFileSync(join(root, 'ideas/done/d.md'), body('d.spec.ts'));
    expect(collectOwedRuns(root).map((r) => [r.slug, r.spec])).toEqual([
      ['a', 'a.spec.ts'],
      ['b', 'b.spec.ts'],
      ['p', 'p.spec.ts'],
    ]);
  });
  it('returns nothing when the idea folders are missing', () => {
    mkdirSync(scratch, { recursive: true });
    root = mkdtempSync(join(scratch, 'owed-runs-'));
    expect(collectOwedRuns(root)).toEqual([]);
  });
});

describe('formatOwedRuns (more)', () => {
  it('lists every row after the count line', () => {
    const rows = [
      { slug: 'a', command: 'ca', spec: 'sa' },
      { slug: 'b', command: 'cb', spec: 'sb' },
    ];
    expect(formatOwedRuns(rows)).toBe('e2e owed runs: 2\n- a: ca\n- b: cb');
  });
});

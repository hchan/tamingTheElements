import { describe, expect, it } from 'vitest';
import { briefFor, countExpects, countSourceLines, rankFiles } from '../../tools/ci/mutation-audit-rank';

describe('mutation-audit-rank', () => {
  it('ranks lowest density first, zero-test files first, ties by path', () => {
    const r = rankFiles([
      { file: 'd.ts', sourceLines: 10, expects: 5 },
      { file: 'b.ts', sourceLines: 10, expects: 1 },
      { file: 'a.ts', sourceLines: 10, expects: 1 },
      { file: 'z.ts', sourceLines: 50, expects: 0 },
      { file: 'c.ts', sourceLines: 100, expects: 20 },
    ]);
    expect(r.map((x) => x.file)).toEqual(['z.ts', 'a.ts', 'b.ts', 'c.ts', 'd.ts']);
    expect(r[0]?.density).toBe(0);
    expect(r[1]?.density).toBeCloseTo(0.1, 10);
  });

  it('counts expects and non-blank non-comment lines', () => {
    expect(countExpects('expect(a).toBe(1);\n  expect(b)\nnotexpect(c)')).toBe(2);
    expect(countSourceLines('// c\n\n/* x */\n * y\nconst a = 1;\n  b();\n')).toBe(2);
  });

  it('--brief names exactly the 3 lowest files', () => {
    const ranked = rankFiles([
      { file: 'w.ts', sourceLines: 10, expects: 9 },
      { file: 'x.ts', sourceLines: 10, expects: 0 },
      { file: 'y.ts', sourceLines: 10, expects: 1 },
      { file: 'z.ts', sourceLines: 10, expects: 2 },
    ]);
    const text = briefFor(ranked);
    for (const f of ['x.ts', 'y.ts', 'z.ts']) expect(text).toContain(`\`${f}\``);
    expect(text).not.toContain('`w.ts`');
    expect(text).toContain('Co-Authored-By: Claude Sonnet 5.5');
  });
});

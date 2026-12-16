// Cases added after mutation probing of the e2e helpers (ideas/done/mutation-probe-e2e-helpers-1216.md): each one is red under its named mutation.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { collectOwedRuns, parseOwedRuns } from '../../tools/ci/e2e-owed-runs';
import { pickLane } from '../../tools/ci/e2e-route-lanes';
import { namedShots } from '../../tools/ci/e2e-shot-names';
import { renderSlowest } from '../../tools/ci/e2e-slowest';
import type { Durations } from '../../tools/ci/touched-specs';
import { P } from './e2e-route-testkit';

describe('e2e-route-lanes: uncounted run bound', () => {
  it('10 named spec files (limit 150 / estimate 15) stay short, 11 go full', () => {
    const files = (n: number): string[] => Array.from({ length: n }, (_, i) => `s${String(i)}.spec.ts`);
    expect(pickLane(P('run', ...files(10)), () => undefined)).toBe('short'); // red when `<=` becomes `<`
    expect(pickLane(P('run', ...files(11)), () => undefined)).toBe('full');
  });
});

describe('e2e-slowest: zero edge cases', () => {
  const base = { schema: 1, source: 't', sha: 'x', recordedAt: '', smoke: { sec: 0, tests: 0 } } as const;
  it('a spec with 0 tests shows s/test as sec / 1 (red when Math.max is dropped)', () => {
    const d: Durations = { ...base, specs: { 'a.spec.ts': { sec: 6, tests: 0 } } };
    expect(renderSlowest(d)).toContain('| a.spec.ts | 6 | 0 | 6.0 | 100.0 |');
  });
  it('a zero-second run shows 0.0 percent, never NaN (red when `total > 0` becomes `>= 0`)', () => {
    const d: Durations = { ...base, specs: { 'a.spec.ts': { sec: 0, tests: 2 } } };
    const out = renderSlowest(d);
    expect(out).toContain('| a.spec.ts | 0 | 2 | 0.0 | 0.0 |');
    expect(out).not.toContain('NaN');
  });
});

describe('e2e-owed-runs: owed detection and scan order', () => {
  it('"unowed" is not the word owed (red when \\b is dropped)', () => {
    expect(parseOwedRuns('x', 'this is unowed: `corepack pnpm e2e -- a.spec.ts`')).toEqual([]);
  });
  describe('collectOwedRuns on a directory tree', () => {
    let root: string;
    beforeEach(() => {
      mkdirSync('.scratch', { recursive: true });
      root = resolve(mkdtempSync(join('.scratch', 'owedprobe-')));
      for (const d of ['brainstorm', 'in-progress', 'done']) mkdirSync(join(root, 'ideas', d), { recursive: true });
    });
    afterEach(() => {
      rmSync(root, { recursive: true, force: true });
    });
    it('reads brainstorm then in-progress, files sorted, never done', () => {
      const w = (d: string, n: string, spec: string): void => { writeFileSync(join(root, 'ideas', d, `${n}.md`), `owed: \`corepack pnpm e2e -- ${spec}\``); };
      w('brainstorm', 'b', 'tests/e2e/b.spec.ts');
      w('brainstorm', 'a', 'tests/e2e/a.spec.ts');
      w('in-progress', 'c', 'tests/e2e/c.spec.ts');
      w('done', 'd', 'tests/e2e/d.spec.ts');
      expect(collectOwedRuns(root).map((r) => r.slug)).toEqual(['a', 'b', 'c']); // red when the done exclusion goes (sort is untestable: readdir is already sorted on APFS)
    });
  });
});

describe('e2e-shot-names: name limits and content types', () => {
  let dir: string;
  beforeEach(() => {
    mkdirSync('.scratch', { recursive: true });
    dir = resolve(mkdtempSync(join('.scratch', 'shotprobe-')));
    mkdirSync(join(dir, 'report', 'data'), { recursive: true });
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });
  const write = (atts: object[]): void => {
    mkdirSync(join(dir, 'test-results'), { recursive: true });
    writeFileSync(join(dir, 'test-results', 'p.png'), 'x');
    const withPath = atts.map((a) => ({ ...a, path: 'test-results/p.png' }));
    const r = { suites: [{ specs: [{ file: 'f.spec.ts', title: 't', tests: [{ results: [{ attachments: withPath }] }] }] }] };
    writeFileSync(join(dir, 'results.json'), JSON.stringify(r));
  };
  it('each slug is cut at exactly 80 characters (red when 80 becomes 81)', () => {
    write([{ name: 'a'.repeat(100), contentType: 'image/png' }]);
    expect(namedShots(dir).map((s) => s.name)).toEqual([`f-spec-t-${'a'.repeat(80)}.png`]);
  });
  it('only content types starting with image/ count (red when startsWith becomes includes)', () => {
    write([{ name: 'n', contentType: 'text/image-notes' }]);
    expect(namedShots(dir)).toEqual([]);
  });
});

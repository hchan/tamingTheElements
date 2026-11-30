import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { fileFlakyIdeas, recordNight, slugOf, type Nights } from '../../tools/ci/flake-idea';

const base = resolve(import.meta.dirname, '../../.scratch/flake-idea');
let root = '';
afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});
function fresh(): string {
  mkdirSync(base, { recursive: true });
  root = mkdtempSync(resolve(base, 'r-'));
  mkdirSync(resolve(root, 'ideas/brainstorm'), { recursive: true });
  return root;
}
const night = (date: string, passes: number): Nights => ({ 'tests/e2e/a.spec.ts': [{ date, runs: 20, passes }] });
function run(nights: Nights, spec: string, dates: string[], passes: number): Nights {
  let n = nights;
  for (const d of dates) n = recordNight(n, [{ spec, runs: 20, passes, p90Ms: 1 }], d);
  return n;
}
const files = (): string[] => readdirSync(resolve(root, 'ideas/brainstorm'));

describe('flake-idea', () => {
  it('files one idea after 85% on 3 nights, none again on night 4', () => {
    fresh();
    const spec = 'tests/e2e/a.spec.ts';
    let n = run({}, spec, ['2026-11-01', '2026-11-02'], 17);
    expect(fileFlakyIdeas(n, root, '2026-11-02')).toEqual([]);
    n = run(n, spec, ['2026-11-03'], 17);
    expect(fileFlakyIdeas(n, root, '2026-11-03')).toEqual([`ideas/brainstorm/flaky-${slugOf(spec)}.md`]);
    expect(files()).toEqual(['flaky-tests-e2e-a-spec-ts.md']);
    expect(readFileSync(resolve(root, 'ideas/brainstorm', files()[0] ?? ''), 'utf8')).toMatch(/^status: idea$/m);
    n = run(n, spec, ['2026-11-04'], 17);
    expect(fileFlakyIdeas(n, root, '2026-11-04')).toEqual([]);
    expect(files()).toHaveLength(1);
  });
  it('files nothing at 95%, or when one of the 3 nights is clean', () => {
    fresh();
    const spec = 'tests/e2e/a.spec.ts';
    expect(fileFlakyIdeas(run({}, spec, ['d1', 'd2', 'd3'], 19), root, 'd3')).toEqual([]);
    let n = run({}, spec, ['d1', 'd2'], 17);
    n = run(n, spec, ['d3'], 19);
    expect(fileFlakyIdeas(n, root, 'd3')).toEqual([]);
    expect(existsSync(resolve(root, 'ideas/brainstorm/flaky-tests-e2e-a-spec-ts.md'))).toBe(false);
  });
  it('sums same-date rows into one night', () => {
    expect(night('d1', 17)['tests/e2e/a.spec.ts']).toHaveLength(1);
    const n = run(run({}, 'x', ['d1'], 10), 'x', ['d1'], 10);
    expect(n.x).toEqual([{ date: 'd1', runs: 40, passes: 20 }]);
  });
});

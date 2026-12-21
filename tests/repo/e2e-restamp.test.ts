import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { E2E_TARGET_SEC, collectRestamp, restamp, targetLine } from '../../tools/ci/e2e-restamp';
import type { Durations } from '../../tools/ci/touched-specs';

const old: Durations = {
  schema: 1, source: 's', sha: 'x', recordedAt: 'r', smoke: { sec: 5, tests: 3 },
  specs: { 'a.spec.ts': { sec: 10, tests: 2, srcTests: 2 }, 'b.spec.ts': { sec: 20, tests: 4, srcTests: 4, upperBound: true }, 'c.spec.ts': { sec: 7, tests: 1, srcTests: 1 } },
};
const spec = (file: string, ms: number) => ({ title: 't', file, tests: [{ results: [{ duration: ms }] }] });
const res = { config: { rootDir: '/x/tests/e2e' }, suites: [{ specs: [spec('a.spec.ts', 30000), spec('c.spec.ts', 100), spec('new.spec.ts', 200)] }] };
const meta = { source: 'nightly', sha: 'abc', recordedAt: 'now' };

describe('e2e restamp', () => {
  it('updates only specs that ran, never lowers a recorded spec to 0, adds new ones at >= 1 s', () => {
    const r = restamp(old, res, meta);
    expect(r.next.specs['a.spec.ts']?.sec).toBe(30);
    expect(r.next.specs['a.spec.ts']?.srcTests).toBe(2);
    expect(r.next.specs['b.spec.ts']).toEqual(old.specs['b.spec.ts']);
    expect(r.next.specs['c.spec.ts']).toEqual(old.specs['c.spec.ts']);
    expect(r.next.specs['new.spec.ts']?.sec).toBe(1);
    expect(r.line).toBe('e2e-durations: re-stamped 2 of 3 specs that ran (measured; merge-only, none lowered to 0)');
    expect(r.measuredSec).toBe(30);
    expect(JSON.parse(r.text)).toEqual(r.next);
  });
  it('prints one labelled measured-vs-target line', () => {
    expect(E2E_TARGET_SEC).toBe(1800);
    expect(targetLine('important', 900)).toBe('important tier: 900 s measured (15.0 min) vs 1800 s target: within');
    expect(targetLine('important', 2000)).toContain('over by 200 s');
  });
  it('collectRestamp writes the proposal and prints two lines; a missing results file prints nothing', () => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    const dir = mkdtempSync(resolve('.scratch/restamp-'));
    mkdirSync(join(dir, 'tools/ci'), { recursive: true });
    writeFileSync(join(dir, 'tools/ci/e2e-durations.json'), JSON.stringify(old));
    writeFileSync(join(dir, 'r.json'), JSON.stringify(res));
    const lines: string[] = [];
    collectRestamp(dir, dir, join(dir, 'r.json'), 'abcdef0123', 'important', new Date(0), (l) => lines.push(l));
    expect(lines).toHaveLength(2);
    expect(lines[1]).toBe('important tier: 30 s measured (0.5 min) vs 1800 s target: within');
    expect((JSON.parse(readFileSync(join(dir, 'e2e-durations.restamped.json'), 'utf8')) as Durations).specs['a.spec.ts']?.sec).toBe(30);
    const none: string[] = [];
    collectRestamp(dir, dir, join(dir, 'nope.json'), 'abc', 'important', new Date(0), (l) => none.push(l));
    expect(none).toEqual([]);
  });
});

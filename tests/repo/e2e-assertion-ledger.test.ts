// Safeguard: shrinking e2e must not silently lose coverage. See docs/TESTING.md (e2e assertion ledger).
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compareCounts, scanExpectCounts, type LedgerEntry } from '../../tools/ci/e2e-expect-count';

const root = resolve(import.meta.dirname, '../..');
const readJson = (p: string): unknown => JSON.parse(readFileSync(resolve(root, p), 'utf8'));
const exists = (p: string): boolean => existsSync(resolve(root, p));

describe('e2e assertion ledger: compareCounts', () => {
  const baseline = { 'tests/e2e/a.spec.ts': 5, 'tests/e2e/b.spec.ts': 2 };
  const ok = { 'tests/e2e/a.spec.ts': 5, 'tests/e2e/b.spec.ts': 9 };
  const dropped = { 'tests/e2e/a.spec.ts': 3, 'tests/e2e/b.spec.ts': 2 };
  const entry = (newHome: string, note = 'moved'): LedgerEntry => ({ spec: 'tests/e2e/a.spec.ts', assertion: 'x', newHome, note });

  it('passes when counts stay or rise', () => {
    expect(compareCounts(baseline, ok, [], () => false)).toEqual([]);
  });
  it('fails a drop without a ledger entry, naming the spec and both options', () => {
    const p = compareCounts(baseline, dropped, [], () => true);
    expect(p).toHaveLength(1);
    expect(p[0]).toContain('tests/e2e/a.spec.ts');
    expect(p[0]).toContain('tests/e2e-removed-assertions.json');
    expect(p[0]).toContain('--write');
  });
  it('fails a deleted spec without a ledger entry', () => {
    expect(compareCounts(baseline, { 'tests/e2e/a.spec.ts': 5 }, [], () => true)[0]).toContain('file deleted');
  });
  it('passes a drop with a ledger entry whose newHome exists', () => {
    expect(compareCounts(baseline, dropped, [entry('tests/x.test.ts')], () => true)).toEqual([]);
  });
  it('fails when the ledger newHome path is missing', () => {
    expect(compareCounts(baseline, dropped, [entry('tests/gone.test.ts')], () => false)).toHaveLength(1);
  });
  it("accepts 'evidence-lane' only with a note", () => {
    expect(compareCounts(baseline, dropped, [entry('evidence-lane')], () => false)).toEqual([]);
    expect(compareCounts(baseline, dropped, [entry('evidence-lane', ' ')], () => false)).toHaveLength(1);
  });
});

describe('e2e assertion ledger: tree', () => {
  it('no e2e spec lost expect( calls without a ledger entry', () => {
    const baseline = readJson('tests/e2e-expect-baseline.json') as Record<string, number>;
    const ledger = readJson('tests/e2e-removed-assertions.json') as LedgerEntry[];
    expect(compareCounts(baseline, scanExpectCounts(root), ledger, exists), 'e2e coverage dropped').toEqual([]);
  });
});

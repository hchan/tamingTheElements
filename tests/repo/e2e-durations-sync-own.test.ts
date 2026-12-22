import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { renderDurations, staleSrcTests, syncSrcTests } from '../../tools/ci/e2e-durations';
import { buildTestsIn, type Durations } from '../../tools/ci/touched-specs';

const root = join(process.cwd(), '.scratch/e2e-durations-sync-own-test/fx');
const body = (n: number): string => Array.from({ length: n }, (_, i) => `  test('t${String(i)}', () => {});\n`).join('');
const base = (): Durations => ({
  schema: 1,
  source: 's',
  sha: 'abc',
  recordedAt: '2026-01-01T00:00:00.000Z',
  smoke: { sec: 4, tests: 2 },
  specs: {
    'a.spec.ts': { sec: 10, tests: 5, srcTests: 1 },
    'b.spec.ts': { sec: 20, tests: 7, upperBound: true },
  },
});

describe('syncSrcTests --only', () => {
  beforeAll(() => {
    rmSync(root, { recursive: true, force: true });
    mkdirSync(join(root, 'tests/e2e'), { recursive: true });
    writeFileSync(join(root, 'tests/e2e/a.spec.ts'), body(3));
    writeFileSync(join(root, 'tests/e2e/b.spec.ts'), body(2));
    writeFileSync(join(root, 'tests/e2e/new.spec.ts'), body(4));
    writeFileSync(join(root, 'tests/e2e/other.spec.ts'), body(1));
  });
  afterAll(() => { rmSync(root, { recursive: true, force: true }); });

  it('re-stamps and adds only the listed specs, leaving the rest byte-identical', () => {
    const d = base();
    const all = ['a.spec.ts', 'b.spec.ts', 'new.spec.ts', 'other.spec.ts'];
    const next = syncSrcTests(d, buildTestsIn(root), all, ['a.spec.ts', 'new.spec.ts']);
    expect(next.specs['a.spec.ts']?.srcTests).toBe(3);
    expect(next.specs['new.spec.ts']?.srcTests).toBe(4);
    expect(next.specs['other.spec.ts']).toBeUndefined();
    expect(JSON.stringify(next.specs['b.spec.ts'])).toBe(JSON.stringify(base().specs['b.spec.ts']));
    expect(next.specs['b.spec.ts']?.srcTests).toBeUndefined();
  });

  it('staleSrcTests honours the list', () => {
    expect(staleSrcTests(base(), buildTestsIn(root), ['a.spec.ts']).map((r) => r.spec)).toEqual(['a.spec.ts']);
  });

  it('an empty list touches nothing', () => {
    const next = syncSrcTests(base(), buildTestsIn(root), ['other.spec.ts'], []);
    expect(renderDurations(next)).toBe(renderDurations(base()));
  });
});

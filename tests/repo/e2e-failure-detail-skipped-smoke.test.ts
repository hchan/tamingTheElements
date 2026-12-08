import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { greenSkippedSmoke, resultFiles } from '../../tools/ci/e2e-failure-detail';

const spec = (title: string, status: string, extra: Record<string, unknown> = {}) => ({
  title, file: 'tests/e2e/menu.spec.ts', line: 7, tests: [{ status, results: [{ status, errors: status === 'unexpected' ? [{ message: 'Error: boom' }] : [] }] }], ...extra,
});
const report = (...specs: unknown[]) => JSON.stringify({ suites: [{ title: 'menu.spec.ts', file: 'tests/e2e/menu.spec.ts', specs }] });

describe('greenSkippedSmoke', () => {
  it('explains a skipped @smoke test (title tag)', () => {
    const s = greenSkippedSmoke(report(spec('opens the menu @smoke', 'skipped')));
    expect(s).not.toBe('');
    expect(s).toContain('skipped @smoke: menu.spec.ts > opens the menu @smoke');
    expect(s).toContain('1 skipped @smoke');
  });
  it('explains a skipped test tagged smoke through the tags field', () => {
    expect(greenSkippedSmoke(report(spec('opens the menu', 'skipped', { tags: ['smoke'] })))).toContain('skipped @smoke');
  });
  it('finds a skipped smoke in a nested suite', () => {
    const nested = JSON.stringify({ suites: [{ title: 'a', suites: [{ title: 'b', file: 'x.spec.ts', specs: [spec('deep @smoke', 'skipped', { file: 'x.spec.ts' })] }] }] });
    expect(greenSkippedSmoke(nested)).toContain('x.spec.ts > deep @smoke');
  });
  it('a real pass is silent', () => { expect(greenSkippedSmoke(report(spec('opens the menu @smoke', 'expected')))).toBe(''); });
  it('a skipped non-smoke test is silent', () => { expect(greenSkippedSmoke(report(spec('opens the menu', 'skipped')))).toBe(''); });
  it('a real failure is not a skip: no skipped-smoke text', () => { expect(greenSkippedSmoke(report(spec('opens the menu @smoke', 'unexpected')))).toBe(''); });
  it('empty text, empty JSON and garbage give an empty string without throwing', () => {
    expect(greenSkippedSmoke('')).toBe('');
    expect(greenSkippedSmoke('{}')).toBe('');
    expect(greenSkippedSmoke('null')).toBe('');
    expect(greenSkippedSmoke('<html>not json</html>')).toBe('');
  });
});

describe('resultFiles', () => {
  const root = mkdtempSync(join(process.cwd(), '.scratch', 'rf-'));
  afterAll(() => { rmSync(root, { recursive: true, force: true }); });
  const put = (id: string, mtimeS: number): string => {
    const dir = join(root, '.scratch', 'remote-e2e', id);
    mkdirSync(dir, { recursive: true });
    const f = join(dir, 'results.json');
    writeFileSync(f, '{}');
    utimesSync(f, mtimeS, mtimeS);
    return f;
  };
  it('returns the env override first, then the newest fresh fetched result; ignores stale ones', () => {
    put('old', 1000);
    put('a', 5000);
    const b = put('b', 6000);
    expect(resultFiles({ PLAYWRIGHT_JSON_OUTPUT_FILE: '/x/r.json' }, root, 4000 * 1000)).toEqual(['/x/r.json', b]);
    expect(resultFiles({}, root, 4000 * 1000)).toEqual([b]);
    expect(resultFiles({}, root, 7000 * 1000)).toEqual([]);
  });
  it('is empty with no override and no results directory', () => { expect(resultFiles({}, join(root, 'nope'), 0)).toEqual([]); });
});

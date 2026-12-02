import { describe, expect, it } from 'vitest';
import { greenSkippedSmoke } from '../../tools/ci/e2e-failure-detail';

const report = (specs: { title: string; file: string; status: string }[]): string =>
  JSON.stringify({ suites: [{ file: 'x.spec.ts', specs: specs.map((s) => ({ title: s.title, file: s.file, tests: [{ status: s.status }] })) }] });

describe('greenSkippedSmoke', () => {
  it('returns an empty string for invalid JSON', () => {
    expect(greenSkippedSmoke('{not json')).toBe('');
  });

  it('returns an empty string for empty input and JSON null without throwing', () => {
    expect(() => greenSkippedSmoke('')).not.toThrow();
    expect(greenSkippedSmoke('')).toBe('');
    expect(greenSkippedSmoke('null')).toBe('');
  });

  it('returns an empty string when no @smoke test was skipped', () => {
    const text = report([
      { title: 'plain skipped', file: 'a.spec.ts', status: 'skipped' },
      { title: 'boots @smoke', file: 'a.spec.ts', status: 'expected' },
    ]);
    expect(greenSkippedSmoke(text)).toBe('');
  });

  it('names a skipped @smoke test in the summary', () => {
    const out = greenSkippedSmoke(report([{ title: 'boots @smoke', file: 'tests/e2e/boot.spec.ts', status: 'skipped' }]));
    expect(out).toContain('skipped @smoke: boot.spec.ts > boots @smoke');
    expect(out).toContain('1 skipped @smoke');
  });
});

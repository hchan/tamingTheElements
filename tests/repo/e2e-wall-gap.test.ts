import { describe, expect, it } from 'vitest';
import { attemptsFromJson, renderWallGap, wallGap } from '../../tools/ci/e2e-wall-gap';

const A = (file: string, startS: number, durS: number, retry = 0, status = 'passed') => ({ file, startMs: startS * 1000, durationMs: durS * 1000, retry, status });

describe('e2e wall gap', () => {
  const attempts = [A('a.spec.ts', 0, 10), A('b.spec.ts', 0, 4), A('c.spec.ts', 2, 6, 1), A('d.spec.ts', 4, 12, 0, 'timedOut')];
  // slots busy: 0-2: 2, 2-4: 3, 4-8: 3 (a,c,d), 8-10: 2 (a,d), 10-16: 1 (d)
  it('computes the histogram, tail and retry numbers', () => {
    const g = wallGap(attempts, { slots: 4 });
    expect(g.wallS).toBe(16);
    expect(g.sumS).toBe(32);
    expect(g.utilisationPct).toBe(50);
    expect(g.busyS).toEqual([0, 6, 4, 6, 0]);
    expect(g.tailAloneS).toBe(6);
    expect(g.tailFile).toBe('d.spec.ts');
    expect(g.retryAttempts).toBe(1);
    expect(g.retryS).toBe(6);
    expect(g.timedOut).toBe(1);
  });
  it('reads Playwright JSON and renders the section', () => {
    const iso = (s: number): string => new Date(Date.UTC(2026, 0, 1, 0, 0, s)).toISOString();
    const report = { suites: [{ file: 'a.spec.ts', specs: [{ file: 'a.spec.ts', tests: [{ results: [{ startTime: iso(0), duration: 5000, retry: 0, status: 'passed' }] }] }] }] };
    const att = attemptsFromJson(report);
    expect(att).toHaveLength(1);
    const md = renderWallGap(wallGap(att, { slots: 1 })).join('\n');
    expect(md).toContain('## Wall gap');
    expect(md).toContain('100% utilised');
  });
  it('handles an empty run', () => {
    expect(wallGap([]).wallS).toBe(0);
  });
});

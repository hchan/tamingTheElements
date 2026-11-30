import { describe, expect, it } from 'vitest';
import { buildReport, formatReport, parseLaunchRows, parseSamples, percentile, summarizeLaunchDeltas } from '../../tools/ci/always5-metrics';

describe('launch load delta', () => {
  const row = (b: number, a: number): string => JSON.stringify({ launchAt: '2026-11-28T10:00:00.000Z', load1Before: b, load1After2min: a });
  it('summarizes per-launch deltas and refuses a cap change below MIN_LAUNCH_ROWS', () => {
    expect(summarizeLaunchDeltas(parseLaunchRows(`${row(2, 5)}\nbad\n${row(3, 4)}\n`))).toMatchObject({ n: 2, maxDelta: 3, enough: false });
    const rows = [1, 2, 3, 4, 5].map((i) => row(i, i + 2)).join('\n');
    expect(summarizeLaunchDeltas(parseLaunchRows(rows))).toEqual({ n: 5, medianDelta: 2, maxDelta: 2, enough: true });
  });
});

const line = (load1: number, mainRed = false): string => JSON.stringify({ t: '2026-11-27T10:00:00.000Z', load1, worktrees: 3, mainRed });

describe('always5 metrics', () => {
  it('parses JSONL and skips bad lines', () => {
    const s = parseSamples(`${line(1)}\nnot json\n{"t":"x","load1":2}\n\n${line(2, true)}\n`);
    expect(s.map((x) => x.load1)).toEqual([1, 2]);
    expect(s[1]?.mainRed).toBe(true);
  });
  it('nearest-rank percentiles', () => {
    expect(percentile([], 50)).toBe(0);
    expect(percentile([5, 1, 3, 2, 4], 50)).toBe(3);
    expect(percentile(Array.from({ length: 20 }, (_, i) => i + 1), 95)).toBe(19);
  });
  it('reports median, p95 and red minutes (5 min per red sample)', () => {
    const r = buildReport(parseSamples([line(2), line(4, true), line(10, true), line(6)].join('\n')));
    expect(r).toMatchObject({ samples: 4, medianLoad: 4, p95Load: 10, redMinutes: 10, medianWorktrees: 3 });
    expect(formatReport(r)).toContain('red 10 min');
    expect(formatReport(buildReport([]))).toContain('no samples');
  });
});

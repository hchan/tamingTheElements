import { describe, expect, it } from 'vitest';
import { parseHistory, parseHistoryCounted } from '../../tools/ci/e2e-runs';

const row = (o: Record<string, unknown>): string => JSON.stringify({ state: 'pass', startedAt: '2026-11-28T06:00:00.000Z', ...o });

describe('parseHistoryCounted', () => {
  it('maps a full valid line to a row', () => {
    const l = row({ sha: 'abc', rawId: 'r', finishedAt: 'f', durationMs: 5, ranOn: 'pc', failed: [1, 2], flaky: [1], unrecorded: [1, 2, 3], reason: 'why' });
    const r = parseHistoryCounted([l]);
    expect(r.corrupt).toBe(0);
    expect(r.bad).toEqual([]);
    expect(r.rows).toEqual([{ state: 'pass', sha: 'abc', rawId: 'r', startedAt: '2026-11-28T06:00:00.000Z', finishedAt: 'f', durationMs: 5, ranOn: 'pc', failed: 2, flaky: 1, unrecorded: 3, reason: 'why' }]);
  });

  it('defaults missing or wrong-typed fields', () => {
    const r = parseHistoryCounted([row({ state: 5, sha: 1, failed: 'x', flaky: null, durationMs: 'n' })]).rows[0];
    expect(r).toMatchObject({ state: '?', sha: '', failed: 0, flaky: 0, unrecorded: 0, durationMs: null, ranOn: '', reason: '' });
    expect(parseHistoryCounted([row({ state: '' })]).rows[0]?.state).toBe('?');
  });

  it('keeps durationMs only when a finite non-negative number', () => {
    const d = (v: unknown): number | null | undefined => parseHistoryCounted([row({ durationMs: v })]).rows[0]?.durationMs;
    expect(d(0)).toBe(0);
    expect(d(-1)).toBeNull();
    expect(d(null)).toBeNull();
  });

  it('skips blank lines without counting them corrupt', () => {
    const r = parseHistoryCounted(['', '   ', row({}), '\t']);
    expect(r.rows).toHaveLength(1);
    expect(r.corrupt).toBe(0);
    expect(r.bad).toEqual([]);
  });

  it('counts torn JSON, null, arrays and scalars as bad with 1-based line numbers', () => {
    const r = parseHistoryCounted(['{"state":', 'null', '[1]', '5', '"s"']);
    expect(r.rows).toEqual([]);
    expect(r.corrupt).toBe(5);
    expect(r.bad.map((b) => b.line)).toEqual([1, 2, 3, 4, 5]);
  });

  it('counts a row with missing or unparsable startedAt as bad', () => {
    const r = parseHistoryCounted([JSON.stringify({ state: 'pass' }), row({ startedAt: 'nope' })]);
    expect(r.rows).toEqual([]);
    expect(r.corrupt).toBe(2);
  });

  it('records the startedAt of the last good row in bad.after and counts blank lines in numbering', () => {
    const r = parseHistoryCounted(['oops', row({ startedAt: '2026-11-28T01:00:00Z' }), '', '{bad', row({ startedAt: '2026-11-28T02:00:00Z' }), 'x']);
    expect(r.bad).toEqual([
      { line: 1, after: '' },
      { line: 4, after: '2026-11-28T01:00:00Z' },
      { line: 6, after: '2026-11-28T02:00:00Z' },
    ]);
    expect(r.corrupt).toBe(r.bad.length);
  });

  it('a bad row without usable startedAt does not become lastGood', () => {
    const r = parseHistoryCounted([row({ startedAt: '2026-11-28T01:00:00Z' }), row({ startedAt: 'nope' }), 'x']);
    expect(r.bad.map((b) => b.after)).toEqual(['2026-11-28T01:00:00Z', '2026-11-28T01:00:00Z']);
  });

  it('a later line with the same non-empty rawId replaces the earlier in place', () => {
    const r = parseHistoryCounted([row({ rawId: 'a', state: 'submitted' }), row({ rawId: 'b' }), row({ rawId: 'a', state: 'pass' })]).rows;
    expect(r.map((x) => x.rawId)).toEqual(['a', 'b']);
    expect(r[0]?.state).toBe('pass');
  });

  it('never merges rows with an empty rawId', () => {
    expect(parseHistoryCounted([row({}), row({})]).rows).toHaveLength(2);
  });
});

describe('parseHistory', () => {
  it('returns only the rows of parseHistoryCounted', () => {
    const lines = [row({ rawId: 'a' }), 'junk', '', row({ rawId: 'b' })];
    expect(parseHistory(lines)).toEqual(parseHistoryCounted(lines).rows);
    expect(parseHistory(lines)).toHaveLength(2);
  });

  it('returns an empty array for no lines', () => {
    expect(parseHistory([])).toEqual([]);
  });
});

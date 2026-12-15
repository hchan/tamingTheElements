import { describe, expect, it } from 'vitest';
import { formatLive, formatQueue, formatReady, parseLive, parseQueue, type LiveRow, type QueueRow, type ReadyRow } from '../../tools/ci/coord-state';

describe('coord-state queue rows', () => {
  const rows: QueueRow[] = [
    { done: false, branch: 'a', id: 'wp-a', risk: 'core', wt: '/w/a', head: 'abc', gate: 'fast', added: '2026-12-15T00:00:00Z' },
    { done: true, branch: 'b', id: 'wp-b', risk: 'normal', wt: '/w/b', head: 'def', gate: 'none', added: '2026-12-15T01:00:00Z', merged: '123abc' },
  ];
  it('round-trips format then parse, merged only when set', () => {
    const text = formatQueue(rows);
    expect(text).toContain('- [x] b | wp-b');
    expect(text).toContain('merged:123abc');
    expect(text.split('\n')[0]).not.toContain('merged:');
    expect(parseQueue(text)).toEqual(rows);
  });
  it('formats no rows as an empty string', () => { expect(formatQueue([])).toBe(''); });
  it('defaults risk=normal and gate=none, skips non-row lines', () => {
    const got = parseQueue('# title\n- [ ] solo | id1\nnot a row\n- [x] | orphan\n');
    expect(got).toEqual([{ done: false, branch: 'solo', id: 'id1', risk: 'normal', wt: '', head: '', gate: 'none', added: '' }]);
  });
});

describe('coord-state live rows', () => {
  const rows: LiveRow[] = [{ agent: 'ag1', worktree: '/w/x', port: '5173', idea: 'idea-x', model: 'sonnet', started: 't0', lastOutput: 't1', state: 'running' }];
  it('round-trips format then parse', () => {
    const text = formatLive(rows);
    expect(text.startsWith('| agent id |')).toBe(true);
    expect(parseLive(text)).toEqual(rows);
  });
  it('formats no rows as the header only', () => { expect(formatLive([]).trim().split('\n')).toHaveLength(2); });
  it('skips header, separator, short and nameless rows', () => {
    expect(parseLive('| agent id | a | b | c | d | e | f | g |\n|---|---|\n| x | only | three |\n| | w | p | i | m | s | l | st |\ntext\n')).toEqual([]);
  });
});

describe('coord-state formatReady', () => {
  it('writes size, lists and sim yes/no', () => {
    const rows: ReadyRow[] = [
      { slug: 's1', size: 'M', files: ['a', 'b'], shared: ['c'], sim: true, probe: ['p'] },
      { slug: 's2', size: 'S', files: [], shared: [], sim: false, probe: [] },
    ];
    expect(formatReady(rows)).toBe('- s1 | size:M | files:a,b | shared:c | sim:yes | probe:p\n- s2 | size:S | files: | shared: | sim:no | probe:\n');
  });
  it('formats no rows as an empty string', () => { expect(formatReady([])).toBe(''); });
});

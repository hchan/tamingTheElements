import { describe, expect, it } from 'vitest';
import { buildRows, formatTable, median, routeFor } from '../../tools/bench/bakeoff-table';

describe('bakeoff-table', () => {
  it('computes medians', () => {
    expect(median([])).toBeNull();
    expect(median([3, 1, 2])).toBe(2);
    expect(median([1, 2, 3, 4])).toBe(2.5);
  });
  it('routes by ratio with a tie band', () => {
    expect(routeFor(10, 5)).toBe('pc');
    expect(routeFor(10, 10)).toBe('either');
    expect(routeFor(10, 30)).toBe('mac');
    expect(routeFor(null, 5)).toBe('unmeasured');
  });
  it('merges machines and formats a table', () => {
    const rows = buildRows(
      { machine: 'mac', jobs: [{ job: 'a', seconds: [10, 12, 11] }, { job: 'b', seconds: [1] }] },
      { machine: 'pc', jobs: [{ job: 'a', seconds: [4, 5, 6] }] },
    );
    expect(rows[0]).toMatchObject({ job: 'a', mac: 11, pc: 5, route: 'pc' });
    expect(rows[1]).toMatchObject({ job: 'b', pc: null, route: 'unmeasured' });
    expect(formatTable(rows)).toContain('| a | 11.00 | 5.00 | 0.45 | pc |');
  });
});

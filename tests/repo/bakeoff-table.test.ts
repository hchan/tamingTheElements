import { spawnSync } from 'node:child_process';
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

  describe('cli', () => {
    const run = (...args: string[]) =>
      spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/bench/bakeoff-table.ts', ...args], { encoding: 'utf8', timeout: 120_000 });
    it('prints usage and exits 2 with no or one argument', () => {
      for (const args of [[], ['only.json']]) {
        const r = run(...args);
        expect(r.status).toBe(2);
        expect(r.stderr.toLowerCase()).toContain('usage');
      }
    });
    it('exits 2 with a one-line message for an unreadable file', () => {
      const r = run('.scratch/nope-a.json', '.scratch/nope-b.json');
      expect(r.status).toBe(2);
      expect(r.stderr).toContain('nope-a.json');
      expect(r.stderr).not.toMatch(/^\s+at /m);
    });
    it('exits 0 for --help', () => {
      const r = run('--help');
      expect(r.status).toBe(0);
      expect(r.stdout.toLowerCase()).toContain('usage');
    });
  });
});

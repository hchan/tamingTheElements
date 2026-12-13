import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { ledgerRefusals, scanLog, scanLogCounted, scanReport } from '../../tools/ci/evidence-shadow-scan';

const LOG = [
  'nightly clean push (2026-12-05T09:00:00.000Z): start',
  'evidence (shadow): would refuse: e2e-full missing',
  'pushed abcdef0 to origin/main (green)',
  'nightly clean push (2026-12-06T09:00:00.000Z): start',
  'evidence (shadow): would refuse: gate stale',
  'evidence (shadow): would refuse: gate stale',
  'nightly push: not pushed',
  'nightly clean push (2026-12-07T09:00:00.000Z): start',
  'evidence (shadow): would allow this push',
  'pushed abcdef1 to origin/main (green)',
].join('\n');

describe('evidence shadow scan', () => {
  it('counts refusals per night and flags nights that pushed anyway', () => {
    expect(scanLog(LOG)).toEqual([
      { night: '2026-12-05', refusals: 1, pushed: true },
      { night: '2026-12-06', refusals: 2, pushed: false },
    ]);
  });
  it('reports false refusal totals and ledger refuse rows per day', () => {
    const l = ledgerRefusals([{ at: '2026-12-05T01:00:00Z', sha: 'a', tree: '', verdict: 'refuse', reasons: [], bound: false }]);
    const out = scanReport(scanLog(LOG), l, { shadowLines: 4, ledgerRows: 1 });
    expect(out).toContain('2026-12-05: 1 would-refuse, PUSHED (false refusal)');
    expect(out).toContain('ledger 2026-12-05: 1 refuse row(s)');
    expect(out.at(-1)).toBe('2 night(s) with refusals, 1 false refusal night(s)');
  });
  const none = new Map<string, number>();
  it('is vacuous with an empty log and no ledger or an empty ledger', () => {
    const c = scanLogCounted('');
    expect(scanReport(c.nights, none, { shadowLines: c.shadowLines, ledgerRows: -1 })).toEqual(['vacuous: 0 shadow lines, ledger absent']);
    expect(scanReport(c.nights, none, { shadowLines: 0, ledgerRows: 0 })).toEqual(['vacuous: 0 shadow lines, ledger 0 rows']);
  });
  it('is clean when only allow lines were seen', () => {
    const c = scanLogCounted('2026-12-07 x\nevidence (shadow): would allow this push\npushed abcdef1 to origin/main');
    expect(c.shadowLines).toBe(1);
    expect(scanReport(c.nights, none, { shadowLines: c.shadowLines, ledgerRows: -1 })).toEqual(['no would-refuse lines']);
  });
  it('counts a refusal followed by a push as a false refusal', () => {
    const c = scanLogCounted(LOG);
    expect(c.shadowLines).toBe(4);
    expect(c.nights[0]).toEqual({ night: '2026-12-05', refusals: 1, pushed: true });
  });
  it('is not vacuous when the ledger has rows but the log is empty', () => {
    expect(scanReport([], none, { shadowLines: 0, ledgerRows: 3 })).toEqual(['no would-refuse lines']);
  });
});

describe('evidence-shadow-scan argv', () => {
  it('exits 2 on an unknown flag', () => {
    const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/evidence-shadow-scan.ts', '--foo'], { encoding: 'utf8', timeout: 120_000 });
    expect(r.status).toBe(2);
  });
  it('exits 2 on a stray extra argument', () => {
    const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/evidence-shadow-scan.ts', 'a', 'b', 'c'], { encoding: 'utf8', timeout: 120_000 });
    expect(r.status).toBe(2);
  });
});

import { describe, expect, it } from 'vitest';
import { ledgerRefusals, scanLog, scanReport } from '../../tools/ci/evidence-shadow-scan';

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
    const out = scanReport(scanLog(LOG), l);
    expect(out).toContain('2026-12-05: 1 would-refuse, PUSHED (false refusal)');
    expect(out).toContain('ledger 2026-12-05: 1 refuse row(s)');
    expect(out.at(-1)).toBe('2 night(s) with refusals, 1 false refusal night(s)');
    expect(scanReport([])).toEqual(['no would-refuse lines']);
  });
});

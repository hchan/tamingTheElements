import { describe, expect, it } from 'vitest';
import { runSlot } from '../../tools/ci/nightly-diagnose-slot';
import { pendingStatus, notRunStatus, stillRunningStatus } from '../../tools/ci/nightly-status';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('a');
const RAW = 'raw-20261130-230000-full-abc';
const pend = pendingStatus(SHA, RAW, '2026-11-30T23:00:00.000Z');

describe('02:00 collect leaves a still-running job pending', () => {
  it('a busy/unreachable attach after the cutoff stays pending with the job id, not not-run', () => {
    const after = notRunStatus(SHA, pend.startedAt, '2026-12-01T04:30:00.000Z', 94, 'PC unreachable', RAW);
    const keep = stillRunningStatus(pend, after, '2026-12-01T04:30:00.000Z');
    expect(keep).toMatchObject({ state: 'pending', rawId: RAW });
    expect(keep?.reason).toContain('still running');
    expect(keep?.reason).toContain('not cancelled');
  });
  it('a lost job (93) and a finished run keep their own status', () => {
    expect(stillRunningStatus(pend, notRunStatus(SHA, pend.startedAt, 'x', 93, 'PC job lost', RAW), 'x')).toBeUndefined();
    expect(stillRunningStatus(pend, { ...pend, state: 'pass' }, 'x')).toBeUndefined();
  });
});

describe('05:00 slot while the full run may still be executing', () => {
  const mk = (statuses: ('pending' | 'red')[], lockHeld = false) => {
    const calls: string[] = [];
    const lines: string[] = [];
    let i = 0;
    const code = runSlot({
      now: () => new Date('2026-12-01T05:00:00.000Z'),
      diagnose: () => 20,
      fix: () => (calls.push('fix'), 1),
      readFix: () => undefined,
      readNightly: () => ({ state: statuses[Math.min(i, statuses.length - 1)] ?? 'pending', reason: 'r', unrecorded: [], rawId: RAW }),
      collect: () => {
        calls.push('collect');
        i++;
      },
      lockHeld: () => lockHeld,
      notify: (l) => lines.push(l),
      mark: () => undefined,
      fixLog: '/log',
    });
    return { calls, lines, code };
  };
  it('collects a run that finished after 02:00 and runs the fix loop on it', () => {
    expect(mk(['pending', 'red']).calls).toEqual(['collect', 'fix']);
  });
  it('a run still executing stays pending: no fix loop, no second run, says so', () => {
    const r = mk(['pending']);
    expect(r.calls).toEqual(['collect']);
    expect(r.lines.at(-1)).toContain('still executing on the PC; no second run submitted');
  });
  it('does not collect twice while the 02:00 job holds the lock', () => {
    const r = mk(['pending'], true);
    expect(r.calls).toEqual([]);
    expect(r.lines.some((l) => l.includes('not collecting twice'))).toBe(true);
  });
});

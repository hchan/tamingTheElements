import { describe, expect, it } from 'vitest';
import { decideResubmit, isJobLost, type ResubmitInput } from '../../tools/ci/nightly-resubmit';
import { notRunStatus } from '../../tools/ci/nightly-status';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('a');
const lost = notRunStatus(SHA, new Date(2026, 11, 1, 1, 0).toISOString(), new Date(2026, 11, 1, 3, 20).toISOString(), 93, 'PC job lost');
const base = (o: Partial<ResubmitInput> = {}): ResubmitInput => ({ status: lost, probeUp: true, priorResubmits: 0, now: new Date(2026, 11, 1, 3, 30), ...o });

describe('decideResubmit', () => {
  it('resubmits a lost job when the PC is up', () => {
    const d = decideResubmit(base());
    expect(d.resubmit).toBe(true);
    expect(d.reason).toContain('resubmit');
  });
  it('recognises a lost job by reason as well as exit', () => {
    expect(isJobLost(notRunStatus(SHA, '', '', null, 'PC job lost'))).toBe(true);
    expect(isJobLost(notRunStatus(SHA, '', '', 1, 'precheck failed'))).toBe(false);
  });
  it('never resubmits a red run or a precheck failure', () => {
    expect(decideResubmit(base({ status: { ...lost, state: 'red', exit: 1 } })).resubmit).toBe(false);
    const pre = notRunStatus(SHA, lost.startedAt, lost.finishedAt, 1, 'precheck failed at aaaaaaa; not submitted');
    expect(decideResubmit(base({ status: pre })).reason).toContain('not a lost job');
  });
  it('resubmits at most once per night', () => {
    const d = decideResubmit(base({ priorResubmits: 1 }));
    expect(d.resubmit).toBe(false);
    expect(d.reason).toContain('already resubmitted');
  });
  it('waits for the PC probe', () => {
    const d = decideResubmit(base({ probeUp: false }));
    expect(d.resubmit).toBe(false);
    expect(d.reason).toContain('probe is down');
  });
  it('never resubmits after the 07:00 hard stop', () => {
    expect(decideResubmit(base({ now: new Date(2026, 11, 1, 4, 30) })).resubmit).toBe(true);
    const d = decideResubmit(base({ now: new Date(2026, 11, 1, 7, 0) }));
    expect(d.resubmit).toBe(false);
    expect(d.reason).toContain('hard stop');
  });
  it('skips when a full run cannot finish before the hard stop', () => {
    const d = decideResubmit(base({ now: new Date(2026, 11, 1, 5, 0) }));
    expect(d.resubmit).toBe(false);
    expect(d.reason).toMatch(/margin|full run/);
    expect(decideResubmit(base({ now: new Date(2026, 11, 1, 4, 30) })).resubmit).toBe(true);
  });
  it('records a reason when there is no status', () => {
    expect(decideResubmit(base({ status: undefined })).reason).toContain('no readable');
  });
});

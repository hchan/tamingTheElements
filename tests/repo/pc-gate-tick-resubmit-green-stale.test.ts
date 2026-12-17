import { describe, expect, it } from 'vitest';
import { EMPTY_STATUS, GATE_MIN_GAP_MS, decide, type PcGateStatus } from '../../tools/ci/pc-gate-logic';

const NOON = new Date(2026, 11, 17, 12, 5);
const MAIN = 'a'.repeat(40);
const GREEN = 'b'.repeat(40);
const green = (lastSubmitAt: number): PcGateStatus => ({ ...EMPTY_STATUS, sha: GREEN, state: 'pass', lastSubmitAt });
const run = (status: PcGateStatus, over: { nightly?: 'idle' | 'pending'; now?: Date } = {}) =>
  decide({ now: over.now ?? NOON, mainSha: MAIN, status, nightly: over.nightly ?? 'idle', optIn: true });

describe('pc-gate tick resubmits when last green is behind main (pc-gate-tick-resubmit-when-green-stale-1217)', () => {
  it('runs when green is behind main, nothing pending and the last submit was in an earlier clock hour', () => {
    expect(run(green(new Date(2026, 11, 17, 11, 5).getTime()))).toMatchObject({ action: 'run', reason: 'new main sha' });
  });
  it('runs when green has no recorded submit time', () => {
    expect(run({ ...EMPTY_STATUS, sha: GREEN, state: 'pass' })).toMatchObject({ action: 'run' });
  });
  it('skips only by the cadence guards: same clock hour, or under the min gap', () => {
    expect(run(green(new Date(2026, 11, 17, 12, 0).getTime()))).toMatchObject({ action: 'skip', reason: 'a gate was already submitted this clock hour' });
    const early = new Date(2026, 11, 17, 12, 10);
    expect(run(green(early.getTime() - GATE_MIN_GAP_MS + 60_000), { now: early })).toMatchObject({ action: 'skip' });
  });
  it('is held back by a pending nightly and by the nightly window, nothing else', () => {
    const old = green(new Date(2026, 11, 17, 8, 0).getTime());
    expect(run(old, { nightly: 'pending' })).toMatchObject({ action: 'skip', reason: 'nightly run pending' });
    expect(run(old, { now: new Date(2026, 11, 17, 23, 30) })).toMatchObject({ action: 'skip', reason: 'nightly window 22:30-07:00' });
  });
});

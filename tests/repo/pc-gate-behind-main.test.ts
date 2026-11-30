import { describe, expect, it } from 'vitest';
import { EMPTY_STATUS, SUPERSEDE_PENDING_MS, behindMainNote, decide, type PcGateStatus } from '../../tools/ci/pc-gate-logic';

const NOON = new Date(2026, 10, 27, 12, 0);
const MAIN = 'a'.repeat(40);
const OLD = 'b'.repeat(40);
const pend = (sha: string, age: number): PcGateStatus => ({ ...EMPTY_STATUS, sha, state: 'pending', pendingSince: NOON.getTime() - age });

describe('behindMainNote (pc-gate-tick-resubmit-stale)', () => {
  it('names both shas and the minutes left before a queued stale job is superseded', () => {
    const note = behindMainNote(pend(OLD, 10 * 60_000), MAIN, NOON);
    expect(note).toContain('bbbbbbb');
    expect(note).toContain('main is aaaaaaa');
    expect(note).toContain('in 20 min');
    expect(note).toContain('never cancelled');
  });
  it('says now once the supersede age has passed, matching decide()', () => {
    const age = SUPERSEDE_PENDING_MS + 1;
    expect(decide({ now: NOON, mainSha: MAIN, status: pend(OLD, age), nightly: 'idle', optIn: true })).toMatchObject({ superseded: true });
    expect(behindMainNote(pend(OLD, age), MAIN, NOON)).toContain('on main now');
  });
  it('is silent for a job on main or a non-pending status', () => {
    expect(behindMainNote(pend(MAIN, 1000), MAIN, NOON)).toBeNull();
    expect(behindMainNote({ ...pend(OLD, 1000), state: 'pass' }, MAIN, NOON)).toBeNull();
  });
});

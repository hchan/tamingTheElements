import { describe, expect, it } from 'vitest';
import { DEFAULT_LIMITS, PC_SHORT_HOLD_MAX_SEC, PC_SHORT_MAX_LOAD, decide, type Ask, type History, type PcView } from '../../tools/ci/pc-decide';
import { parseProbe } from '../../tools/ci/pc-probe';

const ask = (o: Partial<Ask> = {}): Ask => ({ kind: 'smoke', tests: 20, lane: 'short', laneForced: false, pc: false, detach: false, policy: 'wait', allowMac: false, ...o });
/** A real classified probe (parseProbe: load1 > 10 gives state busy/why load; the router sees this, not a hand-made 'up'). */
const probe = (o: { load1?: number | null; full?: 'idle' | 'busy'; mem_kb?: number } = {}): PcView => {
  const lines = ['v=1', 'pid1_age=5000', 'nproc=16', `mem_kb=${String(o.mem_kb ?? 16000000)}`, 'disk_kb=200000000', 'gpu=41', 'gpu_apps=0', 'lane_short=idle', 'queued_short=0', 'clone_short=1', `lane_full=${o.full ?? 'idle'}`, 'queued_full=0', 'clone_full=1', 'frames_ok_age=100', 'frames_stall_age=', 'frames=skipped'];
  if (o.load1 !== null) lines.push(`load1=${String(o.load1 ?? 0.4)}`);
  return parseProbe(lines.join('\n'), 0, 1);
};
const none: History = { pcAttempts: 0, macAttempts: 0 };
const hotSpill = (): PcView => {
  const v = probe({ load1: 40 });
  if (v.state === 'up' || v.state === 'busy') return { ...v, lanes: { ...v.lanes, short: 'busy', full: 'idle' }, gpuJobs: 0 };
  return v;
};
const exit93: History = { pcAttempts: 1, macAttempts: 0, last: { where: 'pc', exit: 93 } };

describe('short-lane hold at high PC load', () => {
  it('real probe states: load 25 is busy/load and submits', () => {
    const v = probe({ load1: PC_SHORT_MAX_LOAD });
    expect(v).toMatchObject({ state: 'busy', why: 'load' });
    expect(decide(ask(), v, none, 0, 0)).toMatchObject({ do: 'pc', lane: 'short' });
  });
  it('load above the limit waits', () => {
    expect(decide(ask(), probe({ load1: PC_SHORT_MAX_LOAD + 1 }), none, 0, 0).do).toBe('wait');
  });
  it('bounded: cap-1 waits, cap submits to the PC short lane', () => {
    const v = probe({ load1: 40 });
    expect(decide(ask(), v, none, 0, PC_SHORT_HOLD_MAX_SEC - 1).do).toBe('wait');
    expect(decide(ask(), v, none, 0, PC_SHORT_HOLD_MAX_SEC)).toMatchObject({ do: 'pc', lane: 'short' });
  });
  it('waits while a full run holds the PC', () => {
    expect(decide(ask(), probe({ full: 'busy' }), none, 0, 0).do).toBe('wait');
  });
  it('pcOnly with a hot PC waits, never the Mac', () => {
    expect(decide(ask({ pcOnly: true }), probe({ load1: 40 }), none, 0, 0).do).toBe('wait');
  });
  it('busy/ram with no load1 is not held', () => {
    const v = probe({ load1: null, mem_kb: 1000000 });
    expect(v).toMatchObject({ state: 'busy', why: 'ram' });
    expect(decide(ask(), v, none, 0, 0).do).toBe('pc');
  });
  it('a retry after PC exit 93 is held too, then submitted at the cap', () => {
    const v = probe({ load1: 40 });
    expect(decide(ask(), v, exit93, 0, 0).do).toBe('wait');
    expect(decide(ask(), v, exit93, 0, PC_SHORT_HOLD_MAX_SEC)).toMatchObject({ do: 'pc', lane: 'short' });
  });
  it('hot PC with a busy short lane and an idle full lane holds instead of spilling to the full lane', () => {
    expect(decide(ask(), hotSpill(), none, 0, 0).do).toBe('wait');
  });
  it('does not hold an explicit --pc request', () => {
    expect(decide(ask({ pc: true }), probe({ load1: 40 }), none, 0, 0).do).toBe('pc');
  });
  it('does not hold a forced full-lane run', () => {
    expect(decide(ask({ kind: 'run', lane: 'full', laneForced: true, tests: 300 }), probe({ load1: 40 }), none, 0, 0).do).toBe('pc');
  });
  it('policy mac at PC load 40 is not held by the short-hold rule (Mac-eligible job takes the busy wait, then the Mac)', () => {
    const v = probe({ load1: 40 });
    const w = decide(ask({ policy: 'mac' }), v, none, 0, 0);
    expect(w).toMatchObject({ do: 'wait' });
    expect(w.do === 'wait' && w.why).not.toContain('holding short job');
    expect(decide(ask({ policy: 'mac' }), v, none, 0, DEFAULT_LIMITS.pcBusyWaitSec)).toMatchObject({ do: 'mac' });
  });
  it('the cap is one budget per router call: waitedSec accumulates across retries, it is not reset per retry', () => {
    const v = probe({ load1: 40 });
    // e2e-route keeps one `waited` counter for the whole call; a retry after exit 93 sees what the first attempt already waited.
    expect(decide(ask(), v, exit93, 0, PC_SHORT_HOLD_MAX_SEC - 10)).toMatchObject({ do: 'wait', sec: 10 });
    expect(decide(ask(), v, exit93, 0, PC_SHORT_HOLD_MAX_SEC)).toMatchObject({ do: 'pc' });
  });
});

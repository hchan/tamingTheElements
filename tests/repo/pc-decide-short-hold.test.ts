import { describe, expect, it } from 'vitest';
import { PC_SHORT_HOLD_MAX_SEC, PC_SHORT_MAX_LOAD, decide, type Ask, type History, type PcView } from '../../tools/ci/pc-decide';

const ask = (o: Partial<Ask> = {}): Ask => ({ kind: 'smoke', tests: 20, lane: 'short', laneForced: false, pc: false, detach: false, policy: 'wait', allowMac: false, ...o });
const view = (o: Partial<Extract<PcView, { lanes: unknown }>> = {}): PcView => ({ state: 'up', lanes: { short: 'idle', full: 'idle', unit: 'idle' }, gpuJobs: 0, young: false, ...o });
const none: History = { pcAttempts: 0, macAttempts: 0 };

describe('short-lane hold at high PC load', () => {
  it('waits when load1 is above the limit', () => {
    expect(decide(ask(), view({ load1: PC_SHORT_MAX_LOAD + 1 }), none, 0, 0).do).toBe('wait');
  });
  it('submits at the limit', () => {
    expect(decide(ask(), view({ load1: PC_SHORT_MAX_LOAD }), none, 0, 0).do).toBe('pc');
  });
  it('waits while a full run holds the PC', () => {
    expect(decide(ask(), view({ lanes: { short: 'idle', full: 'busy', unit: 'idle' } }), none, 0, 0).do).toBe('wait');
  });
  it('holds a busy PC too when the Mac is not allowed (pcOnly)', () => {
    expect(decide(ask({ pcOnly: true }), view({ state: 'busy', why: 'load', load1: 40 }), none, 0, 0).do).toBe('wait');
  });
  it('is bounded: after the hold cap it submits to the PC, never the Mac', () => {
    expect(decide(ask({ policy: 'mac' }), view({ load1: 40 }), none, 0, PC_SHORT_HOLD_MAX_SEC).do).toBe('pc');
  });
  it('does not hold an explicit --pc request', () => {
    expect(decide(ask({ pc: true }), view({ load1: 40 }), none, 0, 0).do).toBe('pc');
  });
  it('does not hold a forced full-lane run', () => {
    expect(decide(ask({ kind: 'run', lane: 'full', laneForced: true, tests: 300 }), view({ load1: 40 }), none, 0, 0).do).toBe('pc');
  });
});

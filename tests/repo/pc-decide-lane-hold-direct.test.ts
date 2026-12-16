import { describe, expect, it } from 'vitest';
import { PC_SHORT_HOLD_MAX_SEC, PC_SHORT_MAX_LOAD, pcLane, shortHold, type Ask, type PcView } from '../../tools/ci/pc-decide';

type Live = Extract<PcView, { lanes: unknown }>;
const ask = (o: Partial<Ask> = {}): Ask => ({ kind: 'run', tests: 5, lane: 'short', laneForced: false, pc: false, detach: false, policy: 'wait', allowMac: false, ...o });
const live = (o: Partial<Live> = {}): Live => ({ state: 'up', lanes: { short: 'idle', full: 'idle', unit: 'idle' }, gpuJobs: 0, young: false, ...o });
const lanes = (short: 'idle' | 'busy', full: 'idle' | 'busy'): Live['lanes'] => ({ short, full, unit: 'idle' });

describe('pcLane', () => {
  it('spills a busy short lane to an idle full lane with no GPU job', () => {
    expect(pcLane(ask(), live({ lanes: lanes('busy', 'idle') }))).toBe('full');
  });
  it('keeps ask.lane when the short lane is idle', () => {
    expect(pcLane(ask(), live({ lanes: lanes('idle', 'idle') }))).toBe('short');
  });
  it('keeps ask.lane when the lane is forced', () => {
    expect(pcLane(ask({ laneForced: true }), live({ lanes: lanes('busy', 'idle') }))).toBe('short');
  });
  it('keeps ask.lane when a GPU job runs', () => {
    expect(pcLane(ask(), live({ lanes: lanes('busy', 'idle'), gpuJobs: 1 }))).toBe('short');
  });
  it('keeps ask.lane when the full lane is busy too', () => {
    expect(pcLane(ask(), live({ lanes: lanes('busy', 'busy') }))).toBe('short');
  });
  it('keeps a full ask on full', () => {
    expect(pcLane(ask({ lane: 'full' }), live({ lanes: lanes('busy', 'idle') }))).toBe('full');
  });
});

describe('shortHold', () => {
  const hot = live({ load1: PC_SHORT_MAX_LOAD + 1 });
  const fullBusy = live({ lanes: lanes('idle', 'busy') });
  it('does not hold --pc or --pc-detach', () => {
    expect(shortHold(ask({ pc: true }), hot, 0)).toBeUndefined();
    expect(shortHold(ask({ detach: true }), hot, 0)).toBeUndefined();
  });
  it('does not hold a PC that is not live', () => {
    expect(shortHold(ask(), { state: 'down', why: 'unreachable' }, 0)).toBeUndefined();
  });
  it('does not hold a non-short lane', () => {
    expect(shortHold(ask({ lane: 'full' }), hot, 0)).toBeUndefined();
  });
  it('stops holding at the cap', () => {
    expect(shortHold(ask(), hot, PC_SHORT_HOLD_MAX_SEC)).toBeUndefined();
    expect(shortHold(ask(), hot, PC_SHORT_HOLD_MAX_SEC - 1)).toMatchObject({ do: 'wait' });
  });
  it('does not hold at the load limit or with unknown load and idle full lane', () => {
    expect(shortHold(ask(), live({ load1: PC_SHORT_MAX_LOAD }), 0)).toBeUndefined();
    expect(shortHold(ask(), live(), 0)).toBeUndefined();
  });
  it('holds on load with a PC load reason', () => {
    const s = shortHold(ask(), hot, 0);
    expect(s).toEqual({ do: 'wait', sec: 30, why: `PC load ${String(PC_SHORT_MAX_LOAD + 1)}/${String(PC_SHORT_MAX_LOAD)}, holding short job` });
  });
  it('holds while a full run holds the PC', () => {
    const s = shortHold(ask(), fullBusy, 0);
    expect(s).toEqual({ do: 'wait', sec: 30, why: 'full run holds the PC, holding short job' });
  });
  it('load wins the reason when both apply', () => {
    const s = shortHold(ask(), live({ load1: 99, lanes: lanes('idle', 'busy') }), 0);
    expect(s).toMatchObject({ do: 'wait' });
    expect(s && s.do === 'wait' ? s.why : '').toContain('PC load');
  });
  it('caps the wait by the time left', () => {
    const s = shortHold(ask(), fullBusy, PC_SHORT_HOLD_MAX_SEC - 10);
    expect(s).toMatchObject({ do: 'wait', sec: 10 });
  });
  it('holds a busy-state PC the same as up', () => {
    expect(shortHold(ask(), { ...fullBusy, state: 'busy' }, 0)).toMatchObject({ do: 'wait' });
  });
});

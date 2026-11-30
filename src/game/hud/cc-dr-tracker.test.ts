import { describe, expect, it } from 'vitest';
import { CC_DR_RESET_TICKS, CC_RESISTED_KIND, CC_STARTED_KIND, CcDrTracker } from './cc-dr-tracker';

const DAZE = 1;
const ICED = 2;
const started = (tick: number, id: number, cc: number, ticks: number, level: number) => ({ kind: CC_STARTED_KIND, tick, id, cc, ticks, level });
const immune = (tick: number, id: number, cc: number) => ({ kind: CC_RESISTED_KIND, tick, id, cc, reason: 0 });

describe('CcDrTracker', () => {
  it('starts at full and walks half then immune per bucket', () => {
    const t = new CcDrTracker();
    expect(t.state(1, 0, 0)).toEqual({ level: 0, ticksLeft: 0 });
    t.onEvent(started(10, 1, DAZE, 70, 0));
    expect(t.state(1, 0, 11)).toEqual({ level: 1, ticksLeft: 10 + 70 + CC_DR_RESET_TICKS - 11 });
    t.onEvent(started(100, 1, DAZE, 35, 1));
    expect(t.state(1, 0, 101).level).toBe(2);
    expect(t.state(1, 1, 101).level).toBe(0);
    expect(t.state(2, 0, 101).level).toBe(0);
  });

  it('buckets map by kind and share the ward expiry', () => {
    const t = new CcDrTracker();
    t.onEvent(started(0, 1, DAZE, 70, 0));
    t.onEvent(started(100, 1, ICED, 45, 0));
    expect(t.state(1, 1, 101).level).toBe(1);
    expect(t.state(1, 0, 101).ticksLeft).toBe(t.state(1, 1, 101).ticksLeft);
  });

  it('lapses after the reset window and restarts at full', () => {
    const t = new CcDrTracker();
    t.onEvent(started(0, 1, DAZE, 70, 0));
    const end = 70 + CC_DR_RESET_TICKS;
    expect(t.state(1, 0, end - 1).level).toBe(1);
    expect(t.state(1, 0, end).level).toBe(0);
    t.onEvent(started(end + 5, 1, DAZE, 70, 0));
    expect(t.state(1, 0, end + 6).level).toBe(1);
  });

  it('an immune refusal marks immune without refreshing a known ward, and ignores other events and kinds', () => {
    const t = new CcDrTracker();
    t.onEvent(started(0, 1, DAZE, 35, 1));
    const before = t.state(1, 0, 10).ticksLeft;
    t.onEvent(immune(10, 1, DAZE));
    expect(t.state(1, 0, 10)).toEqual({ level: 2, ticksLeft: before });
    t.onEvent({ kind: CC_RESISTED_KIND, tick: 11, id: 1, cc: ICED, reason: 1 });
    t.onEvent({ kind: 42, tick: 11, id: 1, cc: ICED });
    t.onEvent({ kind: CC_STARTED_KIND, tick: 11, id: 1, cc: 0, ticks: 5, level: 0 });
    expect(t.state(1, 1, 12).level).toBe(0);
  });

  it('an immune refusal with a missed start assumes a full window; reset forgets', () => {
    const t = new CcDrTracker();
    t.onEvent(immune(50, 2, ICED));
    expect(t.state(2, 1, 51)).toEqual({ level: 2, ticksLeft: CC_DR_RESET_TICKS - 1 });
    t.reset();
    expect(t.state(2, 1, 51).level).toBe(0);
  });
});

import { describe, expect, it, vi } from 'vitest';
import { SimEventKind, type SimEvent } from '@core/index';
import { simEventBridge } from '../fx/sim-event-bridge';
import { SIM_EVENT } from './tutorial';

// The bridge (fx/sim-event-bridge.ts) dispatches a hand-typed literal on purpose; the lesson listens on SIM_EVENT. Pin both ends.
describe('sim-event literal', () => {
  it('the constant is the literal tte:sim-event', () => {
    expect(SIM_EVENT).toBe('tte:sim-event');
  });

  it('simEventBridge dispatches a super event under SIM_EVENT', () => {
    const spy = vi.fn();
    window.addEventListener(SIM_EVENT, spy);
    const e: SimEvent = {
      tick: 1,
      sourceId: 0,
      kind: SimEventKind.superStarted,
      seq: 0,
      caster: 3,
    };
    simEventBridge(e);
    window.removeEventListener(SIM_EVENT, spy);
    expect(spy).toHaveBeenCalledTimes(1);
    const got = spy.mock.calls[0]?.[0] as CustomEvent;
    expect(got.detail).toEqual({ kind: 'super', caster: 3 });
  });
});

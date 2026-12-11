import { describe, expect, it } from 'vitest';
import { SimEventKind } from '@core/index';
import { simEventsToBenchSupport } from './bench-support-sim-events';
import { BenchSupportFeed } from './bench-support-feed';

const resolve = (id: number) => (id === 5 ? { team: 1, benchSlot: 2 } : id === 6 ? { team: 0, benchSlot: 0 } : undefined);

describe('simEventsToBenchSupport', () => {
  it('maps a bench heal tick and drops a damage tick and a heal on the active hero', () => {
    const out = simEventsToBenchSupport(
      [
        { kind: SimEventKind.otPulse, tick: 10, id: 5, amount: 12, heal: 1 },
        { kind: SimEventKind.otPulse, tick: 10, id: 5, amount: 9, heal: 0 },
        { kind: SimEventKind.otPulse, tick: 10, id: 1, amount: 9, heal: 1 },
      ],
      resolve,
    );
    expect(out).toEqual([{ tick: 10, team: 1, benchSlot: 2, effect: 'heal', value: 12 }]);
  });
  it('maps a targeted cleanse and a tagIn boost, and skips the untargeted forms the sim emits today', () => {
    const out = simEventsToBenchSupport(
      [
        { kind: SimEventKind.cleanse, tick: 20, target: 6, cleared: 2 },
        { kind: SimEventKind.cleanse, tick: 20, cleared: 3 },
        { kind: SimEventKind.tagIn, tick: 21, target: 5, boost: 15 },
        { kind: SimEventKind.tagIn, tick: 21, target: 5, boost: 0 },
        { kind: SimEventKind.tagIn, tick: 21 },
      ],
      resolve,
    );
    expect(out).toEqual([
      { tick: 20, team: 0, benchSlot: 0, effect: 'cleanse', value: 2 },
      { tick: 21, team: 1, benchSlot: 2, effect: 'boost', value: 15 },
    ]);
  });
  it('maps the partner cleanse the sim emits to a cleanse and an armed-boost marker', () => {
    const out = simEventsToBenchSupport([{ kind: SimEventKind.cleanse, tick: 30, id: 0, target: 6, cleared: 0, boost: 1 }], resolve);
    expect(out).toEqual([
      { tick: 30, team: 0, benchSlot: 0, effect: 'cleanse', value: 0 },
      { tick: 30, team: 0, benchSlot: 0, effect: 'boost', value: 1 },
    ]);
  });
  it('feeds shape-coded markers with a number, static under reduced motion', () => {
    const f = new BenchSupportFeed();
    f.push(simEventsToBenchSupport([{ kind: SimEventKind.otPulse, tick: 10, id: 5, amount: 12, heal: 1 }], resolve));
    const m = f.markers(12, true)[1]?.[2]?.[0];
    expect(m?.shape).toBe('heart');
    expect(m?.label).toBe('12');
  });
});

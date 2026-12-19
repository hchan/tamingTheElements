import { describe, expect, it } from 'vitest';
import { SimEventKind } from '@core/index';
import { simEventsToBenchSupport } from './bench-support-sim-events';

/** Resolves every id, so only the mapper's own guards can drop an event. */
const any = (id: number) => ({ team: id % 2, benchSlot: id });

describe('simEventsToBenchSupport (more)', () => {
  it('maps a heal tick only for heal exactly 1', () => {
    const ev = (heal: number | undefined) => ({ kind: SimEventKind.otPulse, tick: 4, id: 3, amount: 7, heal });
    expect(simEventsToBenchSupport([ev(1)], any)).toEqual([{ tick: 4, team: 1, benchSlot: 3, effect: 'heal', value: 7 }]);
    expect(simEventsToBenchSupport([ev(0), ev(2), ev(undefined)], any)).toEqual([]);
  });
  it('reads the heal value from amount, not from the heal flag', () => {
    const out = simEventsToBenchSupport([{ kind: SimEventKind.otPulse, tick: 1, id: 2, amount: 9, heal: 1 }], any);
    expect(out[0]?.value).toBe(9);
  });
  it('drops a heal with no id, no amount or a non finite amount even when the resolver accepts anything', () => {
    const base = { kind: SimEventKind.otPulse, tick: 1, heal: 1 };
    expect(simEventsToBenchSupport([{ ...base, amount: 5 }, { ...base, id: 2 }, { ...base, id: 2, amount: NaN }, { ...base, id: 2, amount: Infinity }], any)).toEqual([]);
  });
  it('keeps a cleanse value of 0 and drops a non finite one', () => {
    const c = { kind: SimEventKind.cleanse, tick: 2, target: 4 };
    expect(simEventsToBenchSupport([{ ...c, cleared: 0 }], any)).toEqual([{ tick: 2, team: 0, benchSlot: 4, effect: 'cleanse', value: 0 }]);
    expect(simEventsToBenchSupport([{ ...c, cleared: NaN }, { ...c, cleared: Infinity }, c], any)).toEqual([]);
  });
  it('cleanse boost marker needs a boost above 0 (1 passes, 0 and negative do not)', () => {
    const c = { kind: SimEventKind.cleanse, tick: 2, target: 4, cleared: 1 };
    expect(simEventsToBenchSupport([{ ...c, boost: 1 }], any).map((x) => x.effect)).toEqual(['cleanse', 'boost']);
    expect(simEventsToBenchSupport([{ ...c, boost: 0 }], any).map((x) => x.effect)).toEqual(['cleanse']);
    expect(simEventsToBenchSupport([{ ...c, boost: -3 }], any).map((x) => x.effect)).toEqual(['cleanse']);
    expect(simEventsToBenchSupport([{ ...c, boost: 25 }], any)[1]?.value).toBe(25);
  });
  it('tagIn needs a target and a boost above 0; the boost carries the tick and slot', () => {
    const t = { kind: SimEventKind.tagIn, tick: 8, target: 5 };
    expect(simEventsToBenchSupport([{ ...t, boost: 1 }], any)).toEqual([{ tick: 8, team: 1, benchSlot: 5, effect: 'boost', value: 1 }]);
    expect(simEventsToBenchSupport([{ ...t, boost: -1 }, { ...t, boost: 0 }, { ...t }, { kind: SimEventKind.tagIn, tick: 8, boost: 9 }], any)).toEqual([]);
    expect(simEventsToBenchSupport([{ kind: SimEventKind.tagIn, tick: 8, target: 5, boost: NaN }], any)).toEqual([]);
  });
  it('ignores other event kinds and keeps event order', () => {
    const out = simEventsToBenchSupport(
      [
        { kind: SimEventKind.tagIn, tick: 9, target: 1, boost: 2 },
        { kind: SimEventKind.cleanse, tick: 3, target: 2, cleared: 1 },
        { kind: -1, tick: 1, id: 1, amount: 5, heal: 1, target: 1, boost: 3 },
      ],
      any,
    );
    expect(out.map((x) => x.tick)).toEqual([9, 3]);
  });
});

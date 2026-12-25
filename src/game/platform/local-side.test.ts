import { describe, expect, it } from 'vitest';
import { SimEventKind, type SimEvent } from '@core/index';
import { LOCAL_SIDE_KEY, LOCAL_TWO_KEY, eventsFor, localSideOf, localTwoOf, teamFor } from './local-side';

/** Built here, not with the a11y kit: src/game/platform (tests too) may import only core and itself. */
const ev = (kind: SimEvent['kind'], fields: Partial<SimEvent> = {}): SimEvent => ({ kind, tick: 1, sourceId: 0, ...fields }) as SimEvent;

const scene = (value: unknown) => ({ registry: { get: (k: string) => (k === LOCAL_SIDE_KEY ? value : undefined) } });

describe('local side', () => {
  it('is 0 unless side 1 was published', () => {
    expect(localSideOf({})).toBe(0);
    expect(localSideOf(scene(undefined))).toBe(0);
    expect(localSideOf(scene(0))).toBe(0);
    expect(localSideOf(scene(1))).toBe(1);
  });

  it('swaps teams 0 and 1 for side 1 only, keeping a draw', () => {
    expect([0, 1, -1].map((t) => teamFor(t, 0))).toEqual([0, 1, -1]);
    expect([0, 1, -1].map((t) => teamFor(t, 1))).toEqual([1, 0, -1]);
  });

  it('hands side 0 the same array, and side 1 copies with team, winner and score swapped', () => {
    const events = [ev(SimEventKind.matchEnded, { winner: 1, won0: 1, won1: 2 }), ev(SimEventKind.died, { team: 0 }), ev(SimEventKind.fight)];
    expect(eventsFor(events, 0)).toBe(events);
    const out = eventsFor(events, 1);
    expect(out[0]).toMatchObject({ winner: 0, won0: 2, won1: 1 });
    expect(out[1]).toMatchObject({ team: 1, sourceId: 0 });
    expect(out[2]).toEqual(events[2]);
    expect(events[0]).toMatchObject({ winner: 1, won0: 1, won1: 2 });
  });
});

describe('local two-player', () => {
  it('is false unless it was published', () => {
    expect(localTwoOf({})).toBe(false);
    expect(localTwoOf({ registry: { get: () => undefined } })).toBe(false);
    expect(localTwoOf({ registry: { get: (k: string) => k === LOCAL_TWO_KEY } })).toBe(true);
  });
});

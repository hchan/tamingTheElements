import { SimEventKind } from '@core/index';
import { describe, expect, it } from 'vitest';
import { ev } from './a11y-event-kit';

describe('ev test helper', () => {
  it('fills tick, sourceId and seq with fixed values and keeps the kind', () => {
    expect(ev(SimEventKind.died)).toEqual({ tick: 1, sourceId: 0, kind: SimEventKind.died, seq: 0 });
  });

  it('copies extra numeric fields onto the event', () => {
    const e = ev(SimEventKind.died, { team: 1, id: 7 });
    expect(e['team']).toBe(1);
    expect(e['id']).toBe(7);
  });

  it('lets the fixed fields win over a colliding extra', () => {
    const e = ev(SimEventKind.died, { tick: 99, sourceId: 5, seq: 3 });
    expect([e.tick, e.sourceId, e.seq]).toEqual([1, 0, 0]);
  });

  it('returns a fresh object each call', () => {
    expect(ev(SimEventKind.died)).not.toBe(ev(SimEventKind.died));
  });
});

import { SimEventKind, type RenderView, type SimEvent } from '@core/index';
import { describe, expect, it } from 'vitest';
import { CLEANSE_COOLDOWN, CleanseClock, cleanseClockOf } from './cleanse-clock';

const cast = (sourceId: number): SimEvent => ({ tick: 1, sourceId, kind: SimEventKind.cleanse, seq: 0, element: 2, team: 0, cleared: 1 });

describe('CleanseClock (mutation audit)', () => {
  it('keeps a cooldown when the same tick is synced again in the same round', () => {
    const c = new CleanseClock();
    c.sync(1, 10);
    c.consume([cast(3)], 10);
    c.sync(1, 10);
    expect(c.leftIn(3, 10)).toBe(CLEANSE_COOLDOWN);
  });
  it('treats the first sync as a new round even for round 0', () => {
    const c = new CleanseClock();
    c.consume([cast(3)], 10);
    c.sync(0, 10);
    expect(c.leftIn(3, 10)).toBe(0);
  });
  it('shares one clock per view and keeps views apart', () => {
    const a = {} as RenderView;
    const b = {} as RenderView;
    expect(cleanseClockOf(a)).toBe(cleanseClockOf(a));
    expect(cleanseClockOf(a)).not.toBe(cleanseClockOf(b));
  });
});

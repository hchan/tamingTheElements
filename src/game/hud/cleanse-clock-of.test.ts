import { SimEventKind, type RenderView, type SimEvent } from '@core/index';
import { describe, expect, it } from 'vitest';
import { CLEANSE_COOLDOWN, CleanseClock, cleanseClockOf } from './cleanse-clock';

const viewStub = (): RenderView => ({}) as unknown as RenderView;
const cast = (sourceId: number): SimEvent => ({ tick: 1, sourceId, kind: SimEventKind.cleanse, seq: 0, element: 2, team: 0, cleared: 1 });

describe('cleanseClockOf', () => {
  it('returns a CleanseClock', () => {
    expect(cleanseClockOf(viewStub())).toBeInstanceOf(CleanseClock);
  });
  it('returns the same clock for the same view on every call', () => {
    const v = viewStub();
    expect(cleanseClockOf(v)).toBe(cleanseClockOf(v));
  });
  it('gives each view its own clock', () => {
    const a = viewStub();
    const b = viewStub();
    expect(cleanseClockOf(a)).not.toBe(cleanseClockOf(b));
  });
  it('keeps state recorded through one call visible through the next', () => {
    const v = viewStub();
    cleanseClockOf(v).consume([cast(7)], 100);
    expect(cleanseClockOf(v).leftIn(7, 100)).toBe(CLEANSE_COOLDOWN);
    expect(cleanseClockOf(viewStub()).leftIn(7, 100)).toBe(0);
  });
});

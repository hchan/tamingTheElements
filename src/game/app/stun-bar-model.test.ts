import { describe, expect, it } from 'vitest';
import { stunBarView, STUN_WARNING_FRACTION, type StunMeterReading } from './stun-bar-model';

const r = (o: Partial<StunMeterReading>): StunMeterReading => ({ value: 0, max: 100, dizzyTicks: 0, dizzyTotalTicks: 100, ...o });

describe('stunBarView', () => {
  it('is hidden at an empty meter or a bad max', () => {
    expect(stunBarView(r({}))).toEqual({ state: 'hidden', fill: 0, label: '' });
    expect(stunBarView(r({ value: 5, max: 0 })).state).toBe('hidden');
  });
  it('builds, then warns at the threshold', () => {
    expect(stunBarView(r({ value: 50 }))).toEqual({ state: 'building', fill: 0.5, label: 'Shaken' });
    expect(stunBarView(r({ value: 100 * STUN_WARNING_FRACTION })).state).toBe('warning');
  });
  it('clamps the fill to 0..1', () => {
    expect(stunBarView(r({ value: 250 })).fill).toBe(1);
    expect(stunBarView(r({ value: -3 })).state).toBe('hidden');
  });
  it('drains while dizzy and ignores the meter value', () => {
    expect(stunBarView(r({ value: 100, dizzyTicks: 25 }))).toEqual({ state: 'dizzy', fill: 0.25, label: 'Dizzy' });
    expect(stunBarView(r({ dizzyTicks: 5, dizzyTotalTicks: 0 })).fill).toBe(1);
  });
});

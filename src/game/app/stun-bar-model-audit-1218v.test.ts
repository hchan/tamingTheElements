import { describe, expect, it } from 'vitest';
import { STUN_WARNING_FRACTION, stunBarView } from './stun-bar-model';

const base = { value: 0, max: 100, dizzyTicks: 0, dizzyTotalTicks: 0 };

describe('stun-bar-model audit', () => {
  it('warning fraction is 0.75 and the edge is inclusive', () => {
    expect(STUN_WARNING_FRACTION).toBe(0.75);
    expect(stunBarView({ ...base, value: 75 })).toEqual({ state: 'warning', fill: 0.75, label: 'Rattled' });
    expect(stunBarView({ ...base, value: 74 })).toEqual({ state: 'building', fill: 0.74, label: 'Shaken' });
  });
  it('hides on zero value, zero max, negative max', () => {
    const hidden = { state: 'hidden', fill: 0, label: '' };
    expect(stunBarView({ ...base, value: 0 })).toEqual(hidden);
    expect(stunBarView({ ...base, value: 5, max: 0 })).toEqual(hidden);
    expect(stunBarView({ ...base, value: 5, max: -1 })).toEqual(hidden);
    expect(stunBarView({ ...base, value: 1 }).state).toBe('building');
  });
  it('dizzy drains by ticks over total, clamped, full when total is 0', () => {
    expect(stunBarView({ ...base, value: 50, dizzyTicks: 1, dizzyTotalTicks: 4 })).toEqual({ state: 'dizzy', fill: 0.25, label: 'Dizzy' });
    expect(stunBarView({ ...base, dizzyTicks: 9, dizzyTotalTicks: 4 }).fill).toBe(1);
    expect(stunBarView({ ...base, dizzyTicks: 3, dizzyTotalTicks: 0 }).fill).toBe(1);
    expect(stunBarView({ ...base, dizzyTicks: 3, dizzyTotalTicks: -2 }).fill).toBe(1);
  });
  it('clamps fill above max to 1', () => {
    expect(stunBarView({ ...base, value: 300 })).toEqual({ state: 'warning', fill: 1, label: 'Rattled' });
  });
});

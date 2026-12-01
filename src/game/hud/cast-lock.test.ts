import { describe, expect, it } from 'vitest';
import { SILENCE_TICKS } from '@core/index';
import { castLockOf } from './cast-lock';

describe('castLockOf', () => {
  it('is absent with no silence running', () => {
    expect(castLockOf(0, SILENCE_TICKS)).toBeUndefined();
    expect(castLockOf(-3, SILENCE_TICKS)).toBeUndefined();
    expect(castLockOf(10, 0)).toBeUndefined();
  });
  it('labels a running silence with its time and the fraction left', () => {
    expect(castLockOf(SILENCE_TICKS, SILENCE_TICKS)).toEqual({ label: 'SILENCED 1.2s', note: "Can't cast: silenced", fraction: 1 });
    expect(castLockOf(30, SILENCE_TICKS)?.fraction).toBe(0.5);
  });
  it('is absent for non-finite ticks', () => {
    expect(castLockOf(Infinity, SILENCE_TICKS)).toBeUndefined();
    expect(castLockOf(NaN, SILENCE_TICKS)).toBeUndefined();
    expect(castLockOf(30, Infinity)).toBeUndefined();
  });
  it('clamps the fraction to 1', () => {
    expect(castLockOf(90, SILENCE_TICKS)?.fraction).toBe(1);
  });
});

import { describe, expect, it } from 'vitest';
import { TICK_MS } from '@core/menu-index';
import { STEP_MS } from '../loop/fixed-step-driver';
import { LINGER_MIN_MS, LINGER_TICK_MS, lingerIntervalMs } from './linger';
import { END_DETAIL, END_DETAIL_MAX } from './match-end';
import { TOUR_CONTINUES, TOUR_TEAM_SIZE } from '../app/tour-model';

describe('net and tour constants', () => {
  it('keeps every END_DETAIL word within END_DETAIL_MAX', () => {
    for (const w of Object.values(END_DETAIL)) {
      expect(w.length).toBeGreaterThan(0);
      expect(w.length).toBeLessThanOrEqual(END_DETAIL_MAX);
    }
  });
  it('has unique END_DETAIL words', () => {
    const v = Object.values(END_DETAIL);
    expect(new Set(v).size).toBe(v.length);
  });
  it('ticks at 50 Hz and floors linger at 10 per second', () => {
    expect(LINGER_TICK_MS).toBe(20);
    expect(LINGER_TICK_MS).toBe(TICK_MS);
    expect(STEP_MS).toBe(TICK_MS);
    expect(LINGER_MIN_MS).toBe(100);
    expect(lingerIntervalMs(1)).toBe(LINGER_MIN_MS);
  });
  it('uses 3 heroes and 3 continues per tour', () => {
    expect(TOUR_TEAM_SIZE).toBe(3);
    expect(TOUR_CONTINUES).toBe(3);
  });
});

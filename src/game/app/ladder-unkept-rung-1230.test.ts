import { describe, expect, it } from 'vitest';
import { climbRung, recordClimbRung } from '../platform/climb-record';
import { LadderClimb } from './tour-challenges';

const SEASON = '2026-S4';

function fakeStore() {
  const map = new Map<string, string>();
  const state = { full: false };
  return {
    state,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (state.full) throw new Error('quota');
      map.set(key, value);
    },
  };
}

describe('a Ladder rung the browser refused to keep', () => {
  it('lasts for the page while nothing newer is stored', () => {
    const store = fakeStore();
    store.state.full = true;
    const climb = new LadderClimb(store);
    expect(climb.move(SEASON, true)).toEqual({ from: 1, to: 2, saved: false });
    store.state.full = false;
    expect(climb.rung(SEASON)).toBe(2);
    expect(climb.move(SEASON, true)).toEqual({ from: 2, to: 3, saved: true });
    expect(climbRung(SEASON, store)).toBe(3);
  });

  it('gives way to the rung another tab stores afterwards', () => {
    const store = fakeStore();
    recordClimbRung(SEASON, 3, store);
    store.state.full = true;
    const climb = new LadderClimb(store);
    climb.move(SEASON, true);
    store.state.full = false;
    recordClimbRung(SEASON, 9, store);
    expect(climb.rung(SEASON)).toBe(9);
    expect(climb.move(SEASON, true)).toEqual({ from: 9, to: 10, saved: true });
    expect(climbRung(SEASON, store)).toBe(10);
  });
});

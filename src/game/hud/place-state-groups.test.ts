import { describe, expect, it } from 'vitest';
import { newPlaceState, resetPlaceState } from './combo-anchor';
import { GROUP_GAP, GROUP_ORDER, GROUP_TITLE, HEADER_H } from './bar-groups';

describe('resetPlaceState', () => {
  it('returns a used placement memory to the state newPlaceState makes', () => {
    const s = { dx: 4, dy: -9, tx: 3, ty: 7, clearMs: 500, placed: true };
    resetPlaceState(s);
    expect(s).toEqual(newPlaceState());
  });

  it('mutates in place and keeps the object identity', () => {
    const s = newPlaceState();
    s.placed = true;
    const same = s;
    resetPlaceState(s);
    expect(s).toBe(same);
    expect(s.placed).toBe(false);
  });
});

describe('bar-groups constants', () => {
  it('orders the three groups hero, common, team', () => {
    expect([...GROUP_ORDER]).toEqual(['hero', 'common', 'team']);
  });

  it('has an upper-case title for every group in the order', () => {
    for (const g of GROUP_ORDER) expect(GROUP_TITLE[g]).toBe(GROUP_TITLE[g].toUpperCase());
    expect(new Set(GROUP_ORDER.map((g) => GROUP_TITLE[g])).size).toBe(GROUP_ORDER.length);
  });

  it('keeps positive gap and header sizes', () => {
    expect(GROUP_GAP).toBeGreaterThan(0);
    expect(HEADER_H).toBeGreaterThan(0);
  });
});

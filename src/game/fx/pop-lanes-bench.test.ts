import { describe, expect, it } from 'vitest';
import { EntityFlag } from '@core/index';
import { POP_CEIL_FLOOR, benchRects, createBench, popCeil } from './pop-lanes';
import { tagPill } from '../hud/slim-hud';

type Fighter = { team: number; flags: number };
const each = (list: Fighter[]) => (cb: (c: Fighter) => void): void => {
  for (const c of list) cb(c);
};
const benched = (team: number): Fighter => ({ team, flags: EntityFlag.benched });
const live = (team: number): Fighter => ({ team, flags: 0 });

describe('createBench', () => {
  it('sits on the scrim floor before any refresh', () => {
    expect(createBench().ceil(0, 2000)).toBe(POP_CEIL_FLOOR);
  });

  it('counts only benched fighters per team and ceils under their rects', () => {
    const bench = createBench();
    bench.refresh(each([benched(0), benched(0), live(0), live(1), benched(1)]));
    const rects = benchRects([2, 1]);
    for (const team of [0, 1]) {
      const pill = tagPill(team);
      expect(bench.ceil(pill.x, pill.x + pill.w)).toBe(popCeil(rects, pill.x, pill.x + pill.w));
      expect(bench.ceil(pill.x, pill.x + pill.w)).toBeGreaterThan(POP_CEIL_FLOOR);
    }
  });

  it('ignores benched fighters outside teams 0 and 1', () => {
    const bench = createBench();
    bench.refresh(each([benched(2), benched(5)]));
    expect(bench.ceil(0, 2000)).toBe(POP_CEIL_FLOOR);
  });

  it('recounts from zero on each refresh, so a returned hero frees the ceiling', () => {
    const bench = createBench();
    bench.refresh(each([benched(0)]));
    const pill = tagPill(0);
    expect(bench.ceil(pill.x, pill.x + pill.w)).toBeGreaterThan(POP_CEIL_FLOOR);
    bench.refresh(each([live(0)]));
    expect(bench.ceil(pill.x, pill.x + pill.w)).toBe(POP_CEIL_FLOOR);
  });
});

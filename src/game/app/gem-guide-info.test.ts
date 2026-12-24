import { describe, expect, it } from 'vitest';
import { GEM_BUFF_TICKS as GUIDE_TICKS, GEM_GUIDE_LIVE, GEM_POWERUPS as GUIDE_POWERS } from '../platform/gem-guide-info';
import { GEMS_ON, GEM_BUFF_TICKS, GEM_POWERUPS } from './gem-powerups';

describe('Guide gem facts stay in step with the gem model', () => {
  it('has the same power-ups, buff length and live flag', () => {
    expect(GUIDE_POWERS).toEqual(GEM_POWERUPS);
    expect(GUIDE_TICKS).toBe(GEM_BUFF_TICKS);
    expect(GEM_GUIDE_LIVE).toBe(GEMS_ON);
  });
});

/** Super jump is off, so a dash ending is the only thing that sets a quake off (gem-earth-air.ts). */
describe('Quake step blurb (help-screens-truth-check-1224)', () => {
  it('names the end of a dash and no landing', () => {
    for (const list of [Object.values(GEM_POWERUPS), Object.values(GUIDE_POWERS)]) {
      const blurb = list.flatMap((l) => l ?? []).find((p) => p.id === 'earth-quake')?.blurb;
      expect(blurb).toBe('Ending a dash shakes and staggers the foe.');
    }
  });
});

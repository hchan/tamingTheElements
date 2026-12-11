import { describe, expect, it } from 'vitest';
import { parseBossArgs } from '../../tools/sim/boss-probe';

describe('boss-probe args', () => {
  it('defaults and parses valid args', () => {
    expect(parseBossArgs([])).toEqual({ seeds: 6 });
    expect(parseBossArgs(['8', '3000'])).toEqual({ seeds: 8, voidHpPm: 3000 });
  });
  for (const bad of ['abc', '', '0', '1e3', '-1', '2.5']) {
    it(`rejects seeds ${JSON.stringify(bad)}`, () => {
      expect(() => parseBossArgs([bad])).toThrow(/seeds/);
    });
    it(`rejects voidHpPm ${JSON.stringify(bad)}`, () => {
      expect(() => parseBossArgs(['8', bad])).toThrow(/voidHpPm/);
    });
  }
});

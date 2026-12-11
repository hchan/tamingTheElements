import { describe, expect, it } from 'vitest';

import { parseRaceDelayMs } from '../../tools/ci/pool-check';

describe('parseRaceDelayMs', () => {
  it('parses plain digit strings', () => {
    expect(parseRaceDelayMs('0')).toBe(0);
    expect(parseRaceDelayMs('250')).toBe(250);
    expect(parseRaceDelayMs('007')).toBe(7);
  });
  it('falls back to the default 0 for everything else', () => {
    for (const bad of [undefined, '', '1e3', '0x10', ' 5', '5 ', '-5', '+5', '1.5', 'abc', '9'.repeat(30)]) {
      expect(parseRaceDelayMs(bad), String(bad)).toBe(0);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { parseLogArgs } from '../../tools/ci/pool-check-next';

describe('parseLogArgs strict integers', () => {
  for (const flag of ['--files', '--tool-calls']) {
    for (const bad of ['', ' ', '0x10', '1e2', '-1']) {
      it(`${flag} ${JSON.stringify(bad)} is rejected`, () => {
        expect(parseLogArgs(['slug', flag, bad], 1)).toBeUndefined();
      });
    }
    it(`${flag} accepts 0 and 12`, () => {
      const key = flag === '--files' ? 'files' : 'toolCalls';
      expect(parseLogArgs(['slug', flag, '0'], 1)?.[key]).toBe(0);
      expect(parseLogArgs(['slug', flag, '12'], 1)?.[key]).toBe(12);
    });
  }
});

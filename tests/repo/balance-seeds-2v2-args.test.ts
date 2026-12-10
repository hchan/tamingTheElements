import { describe, expect, it } from 'vitest';
import { ARCADE_2V2_PARAMS, main, parseSeeds2v2 } from '../../tools/sim/balance';

describe('balance --seeds-2v2 parsing', () => {
  it('keeps the fixed seeds by default', () => {
    expect(parseSeeds2v2(undefined)).toBe(ARCADE_2V2_PARAMS.seeds);
  });
  it('honours N', () => {
    expect(parseSeeds2v2('64')).toBe(64);
  });
  it.each(['', '0', '-1', '1.5', 'abc', '0x4'])('rejects %j', (raw) => {
    expect(() => parseSeeds2v2(raw)).toThrow(/--seeds-2v2/);
  });
  it('is refused outside arcade 2v2', () => {
    expect(main(['--seeds-2v2', '4'])).toBe(2);
  });
});

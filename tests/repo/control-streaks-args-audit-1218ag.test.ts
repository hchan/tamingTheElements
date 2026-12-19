import { describe, expect, it } from 'vitest';
import { CONTROL_STREAKS_USAGE, parseControlStreaksArgs } from '../../tools/sim/control-streaks-args';

describe('control-streaks-args audit 1218ag', () => {
  it('defaults', () => {
    expect(parseControlStreaksArgs([])).toEqual({ seeds: 4, minT: 180, topN: 6, level: 3, wallPx: 40, naive: false });
  });

  it('positionals and both flag forms', () => {
    expect(parseControlStreaksArgs(['7', '9', '2', '--level=5', '--wallpx', '12', '--naive'])).toEqual({
      seeds: 7, minT: 9, topN: 2, level: 5, wallPx: 12, naive: true,
    });
    expect(parseControlStreaksArgs(['--level', '1']).level).toBe(1);
  });

  it('rejects bad input with the usage appended', () => {
    expect(() => parseControlStreaksArgs(['--bogus'])).toThrow('unknown flag --bogus\n' + CONTROL_STREAKS_USAGE);
    expect(() => parseControlStreaksArgs(['0'])).toThrow('seeds needs a positive integer, got "0"');
    expect(() => parseControlStreaksArgs(['1', 'x'])).toThrow('minWallTicks needs a positive integer, got "x"');
    expect(() => parseControlStreaksArgs(['--level'])).toThrow('--level needs a positive integer, got undefined');
    expect(() => parseControlStreaksArgs(['--wallpx=-3'])).toThrow('--wallpx needs');
    expect(() => parseControlStreaksArgs(['1', '2', '3', '4'])).toThrow('unexpected argument "4"');
    expect(() => parseControlStreaksArgs(['1.5'])).toThrow('seeds needs');
  });
});

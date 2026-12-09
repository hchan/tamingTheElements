import { describe, expect, it } from 'vitest';
import { parseControlStreaksArgs as p } from '../../tools/sim/control-streaks-args';

describe('control-streaks args', () => {
  it('defaults', () => { expect(p([])).toEqual({ seeds: 4, minT: 180, topN: 6, level: 3, wallPx: 40, naive: false }); });
  it('reads --level=N, --level N and positionals', () => {
    expect(p(['--level=5']).level).toBe(5);
    expect(p(['--level', '5', '2', '90']).level).toBe(5);
    expect(p(['--level', '5', '2', '90'])).toMatchObject({ seeds: 2, minT: 90 });
    expect(p(['--wallpx', '10', '--naive'])).toMatchObject({ wallPx: 10, naive: true });
  });
  it('rejects prefix-matched, NaN, non-positive or missing values', () => {
    for (const a of [['--levelx=9'], ['--level=abc'], ['--level=0'], ['--level=-1'], ['--level'], ['--level=2.5'], ['x'], ['4', '0']]) {
      expect(() => p(a), a.join(' ')).toThrow();
    }
  });
  it('rejects a fourth positional with the usage, still accepts three', () => {
    expect(() => p(['4', '180', '6', '3'])).toThrow(/unexpected argument "3"[\s\S]*usage: tsx/);
    expect(p(['4', '180', '6'])).toMatchObject({ seeds: 4, minT: 180, topN: 6 });
  });
});

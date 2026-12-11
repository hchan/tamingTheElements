import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { main } from '../../tools/sim/run-match';

let errors: string[];

beforeEach(() => {
  errors = [];
  vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => void errors.push(a.join(' ')));
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('sim:match main() integer flags', () => {
  it.each([
    ['--seeds=', 'seeds'],
    ['--seeds=-1', 'seeds'],
    ['--seeds=0', 'seeds'],
    ['--seeds=2.5', 'seeds'],
    ['--seed=1.5', 'seed'],
    ['--seed=0x10', 'seed'],
    ['--max-ticks=0', 'max-ticks'],
    ['--stalemate-ticks=0', 'stalemate-ticks'],
  ])('rejects %s and names the flag', (arg, flag) => {
    expect(main(['--a', 'fiara', '--b', 'pax', arg])).toBe(2);
    expect(errors[0]).toContain(`--${flag}`);
  });
  it('still range-checks --team-size and --ai-level', () => {
    expect(main(['--a', 'fiara', '--b', 'pax', '--team-size=4'])).toBe(2);
    expect(main(['--a', 'fiara', '--b', 'pax', '--ai-level=6'])).toBe(2);
  });
  it('accepts a valid quick run', () => {
    expect(main(['--a', 'fiara', '--b', 'pax', '--seeds=1', '--max-ticks=50'])).toBe(0);
  });
});

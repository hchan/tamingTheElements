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

describe('sim:match main() --difficulty', () => {
  it.each(['0', '0.0', '', '-1', '0x10', '1e2'])('rejects --difficulty=%s and names the flag', (v) => {
    expect(main(['--a', 'fiara', '--b', 'pax', `--difficulty=${v}`, '--seeds=1', '--max-ticks=50'])).toBe(2);
    expect(errors[0]).toContain('--difficulty');
  });
  it.each(['0.25', '0.85', '1.5', '2'])('accepts --difficulty=%s', (v) => {
    expect(main(['--a', 'fiara', '--b', 'pax', `--difficulty=${v}`, '--seeds=1', '--max-ticks=50'])).toBe(0);
  });
});

describe('sim:match main() mode-only flags', () => {
  const quick = ['--seeds=1', '--max-ticks=50'];
  it('rejects --style without --tournament', () => {
    expect(main(['--a', 'fiara', '--b', 'pax', '--style', ...quick])).toBe(2);
    expect(errors[0]).toContain('--style');
  });
  it('rejects --cc without --ruleset arcade', () => {
    expect(main(['--a', 'fiara', '--b', 'pax', '--cc', ...quick])).toBe(2);
    expect(errors[0]).toContain('--cc');
  });
  it('rejects --a/--b with --tournament before any match', () => {
    expect(main(['--tournament', '--a', 'fiara'])).toBe(2);
    expect(errors[0]).toContain('--a/--b');
  });
  it('still accepts --ruleset arcade --cc', () => {
    expect(main(['--a', 'fiara', '--b', 'pax', '--ruleset', 'arcade', '--cc', ...quick])).toBe(0);
  });
});

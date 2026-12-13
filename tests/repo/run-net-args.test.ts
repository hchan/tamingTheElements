import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { main } from '../../tools/sim/run-net';

let errors: string[];
let logs: string[];

beforeEach(() => {
  errors = [];
  logs = [];
  vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => void errors.push(a.join(' ')));
  vi.spyOn(console, 'log').mockImplementation((...a: unknown[]) => void logs.push(a.join(' ')));
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('sim:net main() argument handling', () => {
  it('rejects a negative --ticks with a usage line', () => {
    // `--ticks=-1`: with a space, parseArgs reads `-1` as a flag and fails before num() runs.
    expect(main(['--ticks=-1'])).toBe(2);
    expect(errors).toContain('bad --ticks');
    expect(errors.some((l) => l.startsWith('usage: pnpm sim:net'))).toBe(true);
  });
  it('returns 2 for `--ticks -1` too (parseArgs rejects the bare -1)', () => {
    expect(main(['--ticks', '-1'])).toBe(2);
  });
  it('rejects a non-numeric --seed', () => {
    expect(main(['--seed', 'abc'])).toBe(2);
    expect(errors).toContain('bad --seed');
  });
  it('rejects an unknown flag', () => {
    expect(main(['--bogus'])).toBe(2);
    expect(errors.some((l) => l.startsWith('usage: pnpm sim:net'))).toBe(true);
  });
  it.each([
    ['--loss', '10'],
    ['--dup', '1.5'],
    ['--reorder', '2'],
    ['--ticks', '2.5'],
    ['--delay', '1.5'],
    ['--rollback', '0.5'],
    ['--latency', '1.5'],
    ['--jitter', '0.5'],
    ['--seed', '99999999999999999999'],
  ])('rejects %s %s', (flag, value) => {
    expect(main([flag, value])).toBe(2);
    expect(errors).toContain(`bad ${flag}`);
  });
  it.each([
    [['--seed', '1.5'], 'seed'],
    [['--ticks='], 'ticks'],
    [['--seed='], 'seed'],
    [['--ticks', '10', '--seed', '0x10'], 'seed'],
    [['--ticks', '1e2'], 'ticks'],
  ])('rejects %j as bad --%s', (args, flag) => {
    expect(main(args)).toBe(2);
    expect(errors).toContain(`bad --${flag}`);
  });
  it('still accepts whole --latency and --jitter', () => {
    expect(main(['--ticks', '50', '--latency', '2', '--jitter', '1', '--json'])).toBe(0);
  });
  it('still accepts --loss 1 with whole ticks', () => {
    expect(main(['--ticks', '50', '--loss', '1', '--json'])).toBe(0);
  });
  it('runs a short lossless match and prints in-sync JSON', () => {
    expect(main(['--ticks', '50', '--loss', '0', '--json'])).toBe(0);
    const out = JSON.parse(logs.join('\n')) as { hashesEqual: boolean; desync: unknown };
    expect(out.hashesEqual).toBe(true);
    expect(out.desync).toBeNull();
  });
});

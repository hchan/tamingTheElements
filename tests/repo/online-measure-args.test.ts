import { afterEach, describe, expect, it, vi } from 'vitest';
import { main } from '../../tools/online-measure';

// Bad CLI input must exit 2 before measureMatch runs (no match is simulated here).
describe('online-measure CLI argument errors', () => {
  afterEach(() => vi.restoreAllMocks());

  it('rejects an unknown profile and names the valid ones', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await main(['--profile', 'nope'])).toBe(2);
    expect(err.mock.calls.map((c) => String(c[0])).join('\n')).toContain('ideal, typical, bad');
  });

  it.each([
    ['non-numeric --latency', ['--latency', 'x']],
    ['negative --dup', ['--dup', '-1']],
    ['unknown flag', ['--bogus']],
    ['percent over 100', ['--ticks', '10', '--loss', '150']],
    ['fractional --ticks', ['--ticks', '2.5']],
    ['zero --batch-every', ['--ticks', '10', '--batch-every', '0']],
    ['empty --latency', ['--ticks', '10', '--latency=']],
    ['fractional --seed', ['--ticks', '10', '--seed', '1.5']],
    ['--dup 150', ['--ticks', '10', '--dup', '150']],
    ['--reorder 150', ['--ticks', '10', '--reorder', '150']],
  ])('returns 2 for %s', async (_name, argv) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await main(argv)).toBe(2);
  });
});

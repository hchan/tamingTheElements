import { afterEach, describe, expect, it, vi } from 'vitest';
import { main, MAX_TICKS } from '../../tools/online-measure';

// Bad CLI input must exit 2 before measureMatch runs (no match is simulated here).
describe('online-measure CLI argument errors', () => {
  afterEach(() => vi.restoreAllMocks());

  it('rejects an unknown profile and names the valid ones', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await main(['--profile', 'nope'])).toBe(2);
    expect(err.mock.calls.map((c) => String(c[0])).join('\n')).toContain('ideal, typical, bad');
  });

  it.each([
    ['--ticks 99999999999999999999', ['--ticks', '99999999999999999999']],
    ['--ticks 1e9', ['--ticks', '1e9']],
    ['--ticks over the maximum', ['--ticks', String(MAX_TICKS + 1)]],
    ['--ticks 0', ['--ticks', '0']],
    ['unsafe --seed', ['--ticks', '10', '--seed', '99999999999999999999']],
  ])('exits 2 with "bad --ticks"/flag name for %s', async (_name, argv) => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await main(argv)).toBe(2);
    expect(String(err.mock.calls[0]?.[0])).toMatch(/^bad --(ticks|seed)$/);
  });

  it.each(['toString', 'constructor', '__proto__'])('rejects inherited object key %s as a profile', async (name) => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await main(['--profile', name, '--ticks', '10'])).toBe(2);
    expect(String(err.mock.calls[0]?.[0])).toMatch(/^unknown --profile /);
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

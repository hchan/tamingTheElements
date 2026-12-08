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
  ])('returns 2 for %s', async (_name, argv) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await main(argv)).toBe(2);
  });
});

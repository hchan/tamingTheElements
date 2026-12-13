import { describe, expect, it } from 'vitest';
import { parseArgs } from '../../tools/ci/fallbacks-selftest';

describe('fallbacks-selftest parseArgs', () => {
  it('rejects a flag instead of treating it as a directory', () => {
    expect(parseArgs(['--x']).error).toMatch(/usage/i);
    expect(parseArgs(['-h']).error).toMatch(/usage/i);
  });
  it('rejects more than one path', () => {
    expect(parseArgs(['a', 'b']).error).toMatch(/usage/i);
  });
  it('accepts a plain path, a bare `--` and no args', () => {
    expect(parseArgs(['out'])).toEqual({ dir: 'out' });
    expect(parseArgs(['--', 'out'])).toEqual({ dir: 'out' });
    expect(parseArgs([])).toEqual({});
  });
});

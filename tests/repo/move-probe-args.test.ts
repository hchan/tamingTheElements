import { describe, expect, it } from 'vitest';
import { parseProbeArgs } from '../../tools/sim/move-probe';

describe('move-probe argument parsing', () => {
  it('runs with no arguments', () => {
    expect(parseProbeArgs([])).toEqual({ kind: 'run' });
  });
  it('accepts --help', () => {
    expect(parseProbeArgs(['--help'])).toEqual({ kind: 'help' });
  });
  it.each([[['--bogus-zz']], [['foo']], [['--help', '--bogus-zz']]])('rejects %j with usage', (argv) => {
    const r = parseProbeArgs(argv);
    expect(r.kind).toBe('error');
    if (r.kind === 'error') expect(r.message).toMatch(/usage: .*move-probe/i);
  });
});

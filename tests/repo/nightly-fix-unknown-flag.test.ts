import { describe, expect, it } from 'vitest';
import { main } from '../../tools/ci/nightly-fix';
import { calls, claudeCalls, deps, out, useHarness } from './nightly-fix-harness';

describe('nightly-fix main(): unknown commands and flags are refused', () => {
  useHarness();
  it.each([[['--help']], [['run', '--dryrun']], [['run', '--dry_run']], [['bogus']], [['run', 'report']]])('%j returns 2 with the usage line and runs nothing', (argv) => {
    expect(main(argv, deps())).toBe(2);
    expect(out).toContain('usage: nightly-fix.ts');
    expect(claudeCalls()).toEqual([]);
    expect(calls.filter((c) => c.startsWith('git '))).toEqual([]);
    expect(calls.filter((c) => c.includes('merge'))).toEqual([]);
  });
  it('report still works', () => {
    expect(main(['report'], deps())).toBe(0);
    expect(out).not.toContain('usage:');
  });
  it('a bare -- is ignored', () => {
    expect(main(['--', 'report'], deps())).toBe(0);
  });
});

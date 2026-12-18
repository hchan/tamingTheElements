import { describe, expect, it } from 'vitest';
import { findBareRaw as findBare } from '../../.claude/hooks/bare-sleep-loop.mjs';
import { parsePositive } from '../../tools/ci/touched-specs-match';

// Pins for gaps in the bare-wait-loop detector (ideas/done/wait-until-detector-gaps-1218.md).
// Each it.fails flips to a plain it once .claude/hooks/bare-sleep-loop.mjs (or parsePositive) is fixed.
describe('bare-wait-loop detector gaps', () => {
  it('still flags the plain form (control)', () => {
    expect(findBare('while ! test -f x; do sleep 1; done')).toBe(true);
  });

  it('does not flag the helper (control)', () => {
    expect(findBare('sh tools/ci/wait-until.sh --timeout 60 -- test -f x')).toBe(false);
  });

  it('flags a loop that prints before its sleep', () => {
    expect(findBare('while ! test -f x; do echo waiting; sleep 1; done')).toBe(true);
  });

  it.fails('flags an absolute-path /bin/sleep', () => {
    expect(findBare('until test -f x; do /bin/sleep 1; done')).toBe(true);
  });

  it.fails('flags sleep behind a timeout wrapper', () => {
    expect(findBare('until test -f x; do timeout 5 sleep 1; done')).toBe(true);
  });

  it.fails('flags a for loop that sleeps', () => {
    expect(findBare('for i in 1 2 3; do test -f x && break; sleep 1; done')).toBe(true);
  });

  it.fails('parsePositive rejects a value beyond Number.MAX_SAFE_INTEGER', () => {
    expect(() => parsePositive('--n', '99999999999999999999')).toThrow(/--n/);
  });
});

import { describe, expect, it } from 'vitest';
import { findBare, findBareRaw } from '../../.claude/hooks/bare-sleep-loop.mjs';

// Weak-assertion audit of tests/repo/wait-until.test.ts: it only feeds five loop shapes and the real repo files,
// so detector gaps stay green. Gaps are pinned with it.fails (flip to it when the detector is fixed).
describe('bare-sleep-loop detector audit', () => {
  it('still flags a sleep with a fractional-second or variable argument', () => {
    expect(findBareRaw('until test -f x; do sleep 0.5; done')).toBe(true);
    expect(findBareRaw('until test -f x; do sleep $N; done')).toBe(true);
  });
  it('does not flag a sleep after the loop closed', () => {
    expect(findBareRaw('while ! test -f x; do echo w; done; sleep 1')).toBe(false);
  });
  it('findBare ignores a loop that only appears inside a quoted commit message', () => {
    expect(findBare('git commit -m "until x; do sleep 1; done"')).toBe(false);
  });
  it.fails('flags a loop whose body prints the word done before sleeping', () => {
    expect(findBareRaw('while ! test -f x; do echo done; sleep 1; done')).toBe(true);
  });
  it.fails('flags an absolute-path /bin/sleep', () => {
    expect(findBareRaw('until test -f x; do /bin/sleep 1; done')).toBe(true);
  });
});

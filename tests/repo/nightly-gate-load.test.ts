import { describe, expect, it } from 'vitest';
import { loadInducedTimeout, loadTimeoutNote, timeoutOnlyRed } from '../../tools/ci/nightly-gate-load';

const ESC = String.fromCharCode(27);
const timeoutOut = [
  `[test] ${ESC}[41m FAIL ${ESC}[49m core src/core/agents/scripted-ai/index.test.ts > a > b`,
  `[test] ${ESC}[31mError${ESC}[22m: Test timed out in 240000ms.`,
  '[test]  FAIL   core  src/core/sim/systems/arcade/super-timing.test.ts > x > y',
  '[test] Error: Test timed out in 240000ms.',
  '  ok   lint         1526.2 s',
  '  FAIL test         2253.4 s',
].join('\n');

describe('nightly gate load guard (2026-12-23 NOT PUSHED)', () => {
  it('a red of only test timeouts is timeout-only, with or without ANSI', () => {
    expect(timeoutOnlyRed(timeoutOut)).toBe(true);
  });
  it('an assertion failure next to a timeout is not timeout-only', () => {
    expect(timeoutOnlyRed(`${timeoutOut}\n[test]  FAIL   repo  tests/repo/a.test.ts > x\nAssertionError: nope`)).toBe(false);
  });
  it('a lint failure is not timeout-only', () => {
    expect(timeoutOnlyRed(`${timeoutOut}\n  FAIL lint         63 s`)).toBe(false);
  });
  it('no failing test at all is not timeout-only', () => {
    expect(timeoutOnlyRed('  FAIL test 3 s')).toBe(false);
  });
  it('retries only when loaded: load1 129 yes, idle 3 no, either end counts', () => {
    expect(loadInducedTimeout(timeoutOut, 129, 5)).toBe(true);
    expect(loadInducedTimeout(timeoutOut, 3, 40)).toBe(true);
    expect(loadInducedTimeout(timeoutOut, 3, 5)).toBe(false);
    expect(loadInducedTimeout('  FAIL lint 1 s', 129, 129)).toBe(false);
  });
  it('the note carries the label and both loads', () => {
    expect(loadTimeoutNote(129, 60.25, false)).toContain('load-induced timeout');
    expect(loadTimeoutNote(129, 60.25, false)).toContain('129.0 at gate start');
    expect(loadTimeoutNote(1, 2, true)).toContain('re-run passed');
  });
});

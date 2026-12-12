import { describe, expect, it } from 'vitest';
import { EXIT_HEAD_NOT_MAIN, TRAILER, headNotMainMessage, mergeMessage, parseArgs } from '../../tools/ci/merge-queue-args';

describe('parseArgs', () => {
  it('returns defaults for two positionals', () => {
    expect(parseArgs(['br', 'subj'])).toEqual({
      branch: 'br', subject: 'subj', cleanup: false, keepWorktree: false, timeoutSec: 1800, fix: false, allowStale: false,
    });
  });
  it('sets cleanup', () => { expect(parseArgs(['a', 'b', '--cleanup'])?.cleanup).toBe(true); });
  it('sets keepWorktree', () => { expect(parseArgs(['a', 'b', '--keep-worktree'])?.keepWorktree).toBe(true); });
  it('sets fix', () => { expect(parseArgs(['a', 'b', '--fix'])?.fix).toBe(true); });
  it('sets allowStale', () => { expect(parseArgs(['a', 'b', '--allow-stale'])?.allowStale).toBe(true); });
  it('flags may come before, between or after positionals', () => {
    const r = parseArgs(['--fix', 'a', '--cleanup', 'b', '--allow-stale']);
    expect(r).toMatchObject({ branch: 'a', subject: 'b', fix: true, cleanup: true, allowStale: true });
  });
  it('parses --timeout', () => { expect(parseArgs(['a', 'b', '--timeout', '60'])?.timeoutSec).toBe(60); });
  it('last --timeout wins', () => { expect(parseArgs(['a', 'b', '--timeout', '5', '--timeout', '7'])?.timeoutSec).toBe(7); });
  it('does not treat the timeout value as a positional', () => {
    expect(parseArgs(['--timeout', '9', 'a', 'b'])).toMatchObject({ branch: 'a', subject: 'b', timeoutSec: 9 });
  });
  it('rejects --timeout with no value', () => { expect(parseArgs(['a', 'b', '--timeout'])).toBeUndefined(); });
  it.each(['abc', '-5', '1.5', '', '1e3', ' 5'])('rejects non-integer --timeout %j', (v) => {
    expect(parseArgs(['a', 'b', '--timeout', v])).toBeUndefined();
  });
  it('rejects --timeout 0', () => { expect(parseArgs(['a', 'b', '--timeout', '0'])).toBeUndefined(); });
  it('a later valid --timeout recovers an earlier bad one', () => {
    expect(parseArgs(['a', 'b', '--timeout', 'x', '--timeout', '3'])?.timeoutSec).toBe(3);
  });
  it('rejects zero, one and three positionals', () => {
    expect(parseArgs([])).toBeUndefined();
    expect(parseArgs(['a'])).toBeUndefined();
    expect(parseArgs(['a', 'b', 'c'])).toBeUndefined();
  });
  it('treats unknown flags as positionals', () => {
    expect(parseArgs(['--bogus', 'a'])).toMatchObject({ branch: '--bogus', subject: 'a' });
    expect(parseArgs(['a', 'b', '--bogus'])).toBeUndefined();
  });
});

describe('mergeMessage', () => {
  it('prefixes Merge and appends the trailer', () => {
    expect(mergeMessage('thing (WP1)')).toBe(`Merge thing (WP1)\n\n${TRAILER}`);
  });
  it('keeps exactly one leading Merge', () => {
    expect(mergeMessage('Merge x')).toBe(`Merge x\n\n${TRAILER}`);
    expect(mergeMessage('Merge Merge x')).toBe(`Merge x\n\n${TRAILER}`);
  });
  it('is case-sensitive and leaves Merger alone', () => {
    expect(mergeMessage('Merger x')).toBe(`Merge Merger x\n\n${TRAILER}`);
    expect(mergeMessage('merge x')).toBe(`Merge merge x\n\n${TRAILER}`);
  });
});

describe('headNotMainMessage', () => {
  it('is undefined on main', () => { expect(headNotMainMessage('main')).toBeUndefined(); });
  it('names a branch', () => { expect(headNotMainMessage('feat')).toContain("HEAD is 'feat', not 'main'"); });
  it('says detached for an empty head', () => { expect(headNotMainMessage('')).toContain('HEAD is detached, not'); });
  it('exports the exit code', () => { expect(typeof EXIT_HEAD_NOT_MAIN).toBe('number'); });
});

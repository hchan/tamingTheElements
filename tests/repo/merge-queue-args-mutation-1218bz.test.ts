import { describe, expect, it } from 'vitest';
import { TRAILER, headNotMainMessage, mergeMessage, parseArgs } from '../../tools/ci/merge-queue-args';

describe('merge-queue-args exact values', () => {
  it('TRAILER is the exact attribution line', () => {
    expect(TRAILER).toBe(['Co-Authored-By: Claude Sonnet 5.5 <noreply', 'anthropic.com>'].join('@'));
  });

  it('mergeMessage strips every leading "Merge " once and keeps case-sensitive prefixes', () => {
    expect(mergeMessage('x')).toBe(`Merge x\n\n${TRAILER}`);
    expect(mergeMessage('Merge x')).toBe(`Merge x\n\n${TRAILER}`);
    expect(mergeMessage('Merge Merge x')).toBe(`Merge x\n\n${TRAILER}`);
    expect(mergeMessage('Merger x')).toBe(`Merge Merger x\n\n${TRAILER}`);
    expect(mergeMessage('merge x')).toBe(`Merge merge x\n\n${TRAILER}`);
    expect(mergeMessage('a Merge x')).toBe(`Merge a Merge x\n\n${TRAILER}`);
  });

  it('parseArgs defaults', () => {
    expect(parseArgs(['b', 's'])).toEqual({
      branch: 'b', subject: 's', cleanup: false, keepWorktree: false, timeoutSec: 1800, fix: false, allowStale: false,
    });
  });

  it('parseArgs sets each flag independently', () => {
    expect(parseArgs(['--cleanup', 'b', 's'])).toMatchObject({ cleanup: true, keepWorktree: false, fix: false, allowStale: false });
    expect(parseArgs(['b', '--keep-worktree', 's'])).toMatchObject({ cleanup: false, keepWorktree: true, fix: false, allowStale: false });
    expect(parseArgs(['b', 's', '--fix'])).toMatchObject({ cleanup: false, keepWorktree: false, fix: true, allowStale: false });
    expect(parseArgs(['b', 's', '--allow-stale'])).toMatchObject({ cleanup: false, keepWorktree: false, fix: false, allowStale: true });
  });

  it('parseArgs keeps positional order and parses --timeout', () => {
    expect(parseArgs(['--timeout', '60', 'first', 'second'])).toMatchObject({ branch: 'first', subject: 'second', timeoutSec: 60 });
    expect(parseArgs(['first', 'second', '--timeout', '1'])?.timeoutSec).toBe(1);
  });

  it('parseArgs rejects bad timeouts and wrong positional counts', () => {
    expect(parseArgs(['b', 's', '--timeout'])).toBeUndefined();
    expect(parseArgs(['b', 's', '--timeout', '0'])).toBeUndefined();
    expect(parseArgs(['b', 's', '--timeout', '-5'])).toBeUndefined();
    expect(parseArgs(['b', 's', '--timeout', '1.5'])).toBeUndefined();
    expect(parseArgs(['b', 's', '--timeout', '10x'])).toBeUndefined();
    expect(parseArgs(['b'])).toBeUndefined();
    expect(parseArgs(['b', 's', 'extra'])).toBeUndefined();
    expect(parseArgs([])).toBeUndefined();
  });

  it('headNotMainMessage is undefined only for main and names the head otherwise', () => {
    expect(headNotMainMessage('main')).toBeUndefined();
    expect(headNotMainMessage('feat')).toBe(
      "merge:queue: refusing to merge: HEAD is 'feat', not 'main' (the queue merges into the checked-out branch). Check out main in the main checkout; the branch is untouched.",
    );
    expect(headNotMainMessage('')).toBe(
      "merge:queue: refusing to merge: HEAD is detached, not 'main' (the queue merges into the checked-out branch). Check out main in the main checkout; the branch is untouched.",
    );
    expect(headNotMainMessage('Main')).toContain("HEAD is 'Main'");
  });
});

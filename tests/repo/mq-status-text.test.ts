import { describe, expect, it } from 'vitest';
import { statusText, zeroAheadStatus } from '../../tools/ci/mq-status-pure';

describe('zeroAheadStatus', () => {
  it('is merged when a merge commit on main has the branch tip as a parent', () => {
    expect(zeroAheadStatus('b', { branchSha: 'x', mainSha: 'y', mergedIntoMain: true }))
      .toEqual({ branch: 'b', status: 'merged', branchSha: 'x', mainSha: 'y' });
  });
  it('is empty when not merged into main', () => {
    expect(zeroAheadStatus('b', { branchSha: 'x', mainSha: 'y', mergedIntoMain: false }))
      .toEqual({ branch: 'b', status: 'empty', branchSha: 'x', mainSha: 'y' });
  });
});

describe('statusText', () => {
  it('is exactly one line ending in a newline', () => {
    const s = zeroAheadStatus('b', { branchSha: 'x', mainSha: 'y', mergedIntoMain: true });
    expect(statusText(s)).toBe('merged b branch=x main=y\n');
  });
});

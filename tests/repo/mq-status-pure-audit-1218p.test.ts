import { describe, expect, it } from 'vitest';
import { statusFileName, statusText, zeroAheadStatus } from '../../tools/ci/mq-status-pure';

describe('mq-status-pure audit', () => {
  it('statusFileName keeps [A-Za-z0-9.-] and escapes everything else as _ + 4 hex', () => {
    expect(statusFileName('Ab.z-9')).toBe('Ab.z-9.status');
    expect(statusFileName('a/b')).toBe('a_002fb.status');
    expect(statusFileName('a_b')).toBe('a_005fb.status');
    expect(statusFileName('wt x:y')).toBe('wt_0020x_003ay.status');
    expect(statusFileName('é')).toBe('_00e9.status');
  });

  it('statusFileName is injective on underscore vs slash', () => {
    expect(statusFileName('a_002fb')).not.toBe(statusFileName('a/b'));
  });

  it('statusText formats empty status and fields in order', () => {
    const s = zeroAheadStatus('br', { branchSha: 'B1', mainSha: 'M2', mergedIntoMain: false });
    expect(statusText(s)).toBe('empty br branch=B1 main=M2\n');
  });
});

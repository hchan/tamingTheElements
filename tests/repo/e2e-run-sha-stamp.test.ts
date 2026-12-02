import { describe, expect, it } from 'vitest';
import { headWarn, localStamp, ranOnTail } from '../../tools/ci/e2e-run-sha';

describe('e2e ran on: sha and timestamp', () => {
  it('localStamp is local ISO to the minute with an offset', () => {
    expect(localStamp(new Date(2026, 11, 1, 19, 30, 45))).toMatch(/^2026-12-01T19:30[+-]\d\d:\d\d$/);
  });
  it('ranOnTail carries the 7-char sha and the stamp, or sha unknown', () => {
    const t = new Date(2026, 11, 1, 9, 5);
    expect(ranOnTail('bf7ce25aaaaaaaa', t)).toMatch(/^sha bf7ce25, 2026-12-01T09:05[+-]\d\d:\d\d$/);
    expect(ranOnTail(undefined, t)).toMatch(/^sha unknown, /);
  });
  it('headWarn warns when the tested sha differs from HEAD, not when equal, same tree or unknown', () => {
    expect(headWarn('bf7ce25', 'abc1234def')).toMatch(/^WARN: .*bf7ce25.*abc1234/);
    expect(headWarn('abc1234', 'abc1234def')).toBeUndefined();
    expect(headWarn('bf7ce25', 'abc1234def', true)).toBeUndefined();
    expect(headWarn(undefined, 'abc1234def')).toBeUndefined();
  });
});

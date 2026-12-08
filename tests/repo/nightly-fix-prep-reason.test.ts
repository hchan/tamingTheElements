import { describe, expect, it } from 'vitest';
import { nightlyReason } from '../../tools/ci/nightly-fix-prep';

type St = NonNullable<Parameters<typeof nightlyReason>[0]>;
const st = (reason: string, unrecorded: string[] = []): St => ({ state: 'red', reason, unrecorded }) as unknown as St;

describe('nightlyReason', () => {
  it('says no status was recorded when there is none', () => {
    expect(nightlyReason(undefined)).toBe('nightly: no status recorded');
  });
  it('uses a reason verbatim', () => {
    expect(nightlyReason(st('router exit 94'))).toBe('nightly red: router exit 94');
  });
  it('falls back to the unrecorded count for an empty reason', () => {
    expect(nightlyReason(st('', ['a', 'b']))).toBe('nightly red: 2 unrecorded failure(s)');
  });
  it('appends extra in parentheses', () => {
    expect(nightlyReason(st('why'), 'more')).toBe('nightly red: why (more)');
  });
  it('appends nothing for an empty extra', () => {
    expect(nightlyReason(st('why'), '')).toBe('nightly red: why');
  });
});

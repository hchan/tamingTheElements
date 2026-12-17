import { describe, expect, it } from 'vitest';
import { nightlyWindowSkipReason } from '../../tools/ci/pc-gate-logic';

const at = (h: number, m: number) => new Date(2026, 11, 17, h, m);

describe('nightlyWindowSkipReason', () => {
  it('counts minutes to 07:00 before midnight', () => {
    expect(nightlyWindowSkipReason(at(23, 0), 'MST')).toBe('nightly window 22:30-07:00; resumes 07:00 MST in 480 min');
  });
  it('counts minutes to 07:00 after midnight', () => {
    expect(nightlyWindowSkipReason(at(6, 38), 'MST')).toBe('nightly window 22:30-07:00; resumes 07:00 MST in 22 min');
  });
  it('says 1 min at 06:59 and has no resume at exactly 07:00', () => {
    expect(nightlyWindowSkipReason(at(6, 59))).toBe('nightly window 22:30-07:00; resumes 07:00 in 1 min');
    expect(nightlyWindowSkipReason(at(7, 0), 'MST')).toBe('nightly window 22:30-07:00');
  });
});

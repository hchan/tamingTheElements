import { describe, expect, it } from 'vitest';
import { pickPushSha, type PushTipInput } from '../../tools/ci/nightly-push';

const OLD = 'a'.repeat(40);
const TIP = 'b'.repeat(40);
const base: PushTipInput = { tested: OLD, tip: TIP, testedInOrigin: false, testedInMain: true, originInMain: true, tipAhead: 5, secondChance: true };

describe('push second chance gate sha', () => {
  it('gates and pushes main tip, not an older green sha', () => {
    expect(pickPushSha(base)).toBe(TIP);
  });
  it('a tested run already in origin/main gates the tip', () => {
    expect(pickPushSha({ ...base, secondChance: false, testedInOrigin: true })).toBe(TIP);
  });
  it('first-night push keeps the tested sha (later commits stay untested)', () => {
    expect(pickPushSha({ ...base, secondChance: false })).toBe(OLD);
  });
  it('keeps the tested sha when the tip is not a fast-forward or adds nothing', () => {
    expect(pickPushSha({ ...base, originInMain: false })).toBe(OLD);
    expect(pickPushSha({ ...base, tipAhead: 0 })).toBe(OLD);
    expect(pickPushSha({ ...base, tip: '' })).toBe(OLD);
  });
});

import { describe, expect, it } from 'vitest';
import { pickPushSha, type PushTipInput } from '../../tools/ci/nightly-push';

const OLD = 'a'.repeat(40);
const TIP = 'b'.repeat(40);
const base: PushTipInput = { tested: OLD, tip: TIP, testedInOrigin: false, originInMain: true, tipAhead: 5, secondChance: true };

// Replaced 447ea0377's "second chance gates and pushes main's tip": the tip has no e2e evidence and may contain a newer red.
describe('push second chance sha', () => {
  it('second chance never pushes main tip: it keeps the e2e-evidenced sha', () => {
    expect(pickPushSha(base)).toBe(OLD);
    expect(pickPushSha({ ...base, testedInOrigin: true })).toBe(OLD);
  });
  it('a tested run already in origin/main gates the tip on the first-chance clean night only', () => {
    expect(pickPushSha({ ...base, secondChance: false, testedInOrigin: true })).toBe(TIP);
  });
  it('first-night push keeps the tested sha (later commits stay untested)', () => {
    expect(pickPushSha({ ...base, secondChance: false })).toBe(OLD);
  });
  it('keeps the tested sha when the tip is not a fast-forward or adds nothing', () => {
    expect(pickPushSha({ ...base, secondChance: false, testedInOrigin: true, originInMain: false })).toBe(OLD);
    expect(pickPushSha({ ...base, secondChance: false, testedInOrigin: true, tipAhead: 0 })).toBe(OLD);
    expect(pickPushSha({ ...base, secondChance: false, testedInOrigin: true, tip: '' })).toBe(OLD);
  });
});

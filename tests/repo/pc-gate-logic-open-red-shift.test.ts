import { describe, expect, it } from 'vitest';
import { EMPTY_STATUS, hasOpenRed, shiftLocal, type PcGateStatus } from '../../tools/ci/pc-gate-logic';

const st = (over: Partial<PcGateStatus>): PcGateStatus => ({ ...EMPTY_STATUS, ...over });

describe('hasOpenRed', () => {
  it('is false for the empty status', () => { expect(hasOpenRed(EMPTY_STATUS)).toBe(false); });
  it('is true when redSince and firstRedSha are both set', () => {
    expect(hasOpenRed(st({ redSince: 1000, firstRedSha: 'abc' }))).toBe(true);
  });
  it('is false when only redSince is set', () => { expect(hasOpenRed(st({ redSince: 1000 }))).toBe(false); });
  it('is false when only firstRedSha is set', () => { expect(hasOpenRed(st({ firstRedSha: 'abc' }))).toBe(false); });
  it('treats redSince 0 as set (null check, not truthiness)', () => {
    expect(hasOpenRed(st({ redSince: 0, firstRedSha: 'abc' }))).toBe(true);
  });
  it('ignores state: an open red persists through a pass-looking or not-run state', () => {
    expect(hasOpenRed(st({ redSince: 5, firstRedSha: 'a', state: 'pass' }))).toBe(true);
  });
});

describe('shiftLocal', () => {
  const t = new Date(Date.UTC(2026, 11, 1, 12, 0, 0));
  it('returns the same Date instance for offset 0', () => { expect(shiftLocal(t, 0)).toBe(t); });
  it('shifts forward by N minutes', () => { expect(shiftLocal(t, 60).getTime()).toBe(t.getTime() + 3_600_000); });
  it('shifts backward by N minutes', () => { expect(shiftLocal(t, -90).getTime()).toBe(t.getTime() - 5_400_000); });
  it('returns a new Date and leaves the input unchanged', () => {
    const before = t.getTime();
    const r = shiftLocal(t, 1);
    expect(r).not.toBe(t);
    expect(t.getTime()).toBe(before);
  });
});

import { describe, expect, it } from 'vitest';
import { nextSlotMinutes, nextSlotSuffix } from '../../tools/ci/pc-gate-next-slot';

describe('pc-gate next slot', () => {
  it('counts minutes to the next clock hour', () => {
    expect(nextSlotMinutes(new Date(2026, 11, 17, 10, 19, 0))).toBe(41);
    expect(nextSlotMinutes(new Date(2026, 11, 17, 10, 0, 0))).toBe(60);
    expect(nextSlotMinutes(new Date(2026, 11, 17, 10, 59, 30))).toBe(1);
  });
  it('suffix only for the hourly skip reason', () => {
    const now = new Date(2026, 11, 17, 10, 19, 0);
    expect(nextSlotSuffix('a gate was already submitted this clock hour', now)).toBe('; next slot in 41 min');
    expect(nextSlotSuffix('last gate ran under 25 min ago', now)).toBe('');
  });
});

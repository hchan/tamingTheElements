import { describe, expect, it } from 'vitest';
import { DEAD_PER_MIN, OVERUSED_SHARE, RARE_PER_MIN, judge, type SlotUsage } from '../../tools/sim/ability-usage';

// Weak-assertion audit of tests/repo/ability-usage.test.ts (which leans on toBeGreaterThan(0) for the measure run):
// pin the exact verdict boundaries so a < to <= slip goes red. 3000 ticks = one minute, so casts = casts per minute.
const slot = (over: Partial<SlotUsage>): SlotUsage => ({ race: 'x', slot: 0, ability: 'a', kind: 'range', matches: 1, ticks: 3000, casts: 0, activeTicks: 0, hits: 0, damage: 0, ...over });
const verdict = (casts: number, ticks = 3000): string | undefined => judge([slot({ casts, ticks })])[0]?.verdict;

describe('judge verdict boundaries', () => {
  it('exactly DEAD_PER_MIN is rare, just below is dead', () => {
    expect(verdict(DEAD_PER_MIN * 10, 30000)).toBe('rare');
    expect(verdict(DEAD_PER_MIN * 10 - 1, 30000)).toBe('dead');
  });
  it('exactly RARE_PER_MIN is ok, just below is rare', () => {
    expect(verdict(RARE_PER_MIN)).toBe('ok');
    expect(verdict(RARE_PER_MIN * 10 - 1, 30000)).toBe('rare');
  });
  it('overused needs strictly more than OVERUSED_SHARE and more than one slot', () => {
    expect(OVERUSED_SHARE).toBe(0.85);
    const at = judge([slot({ casts: 85 }), slot({ slot: 1, casts: 15 })]);
    expect(at[0]?.verdict).toBe('ok');
    const over = judge([slot({ casts: 86 }), slot({ slot: 1, casts: 14 })]);
    expect(over[0]?.verdict).toBe('overused');
    expect(verdict(100)).toBe('ok');
  });
});

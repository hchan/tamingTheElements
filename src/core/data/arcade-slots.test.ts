import { describe, expect, it } from 'vitest';
import { ARCADE_SLOT_TABLE } from './arcade-slots';

describe('arcade slot table', () => {
  it('lists every kind once', () => {
    const kinds = ARCADE_SLOT_TABLE.map((r) => r.kind);
    expect(new Set(kinds).size).toBe(kinds.length);
    expect(kinds).toHaveLength(12);
  });
  it('fills hero slots 1..3 exactly once, only in the hero group', () => {
    const slots = ARCADE_SLOT_TABLE.flatMap((r) => r.heroSlots).sort((a, b) => a - b);
    expect(slots).toEqual([1, 2, 3]);
    for (const r of ARCADE_SLOT_TABLE) if (r.heroSlots.length > 0) expect(r.group).toBe('hero');
  });
  it('is frozen', () => {
    expect(Object.isFrozen(ARCADE_SLOT_TABLE)).toBe(true);
    expect(Object.isFrozen(ARCADE_SLOT_TABLE[0])).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '../../src/core/data/characters';
import { measure, traceTable } from '../../tools/gen/gen-frame-trace';

describe('frame trace heals', () => {
  it('a heal cast gets a buff start from an hp rise, not the cooldown fallback', () => {
    const via = new Set<string>();
    for (const c of CHARACTERS) {
      if (c.element === 'void') continue;
      for (const slot of [0, 1]) { const m = measure(c.id, 90, slot); if (m && m.row.buff >= 0) via.add(m.via); }
    }
    expect(via.has('hp')).toBe(true);
  });
  it('a second run is identical and non-trivial', () => {
    const a = traceTable();
    expect(Object.keys(a).length).toBeGreaterThan(10);
    expect(Object.keys(a)).not.toContain('void');
    expect(traceTable()).toEqual(a);
  });
});

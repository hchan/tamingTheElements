import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '../../src/core/data/characters';
import { ROSTER } from '../../tools/sim/board-paper';

/** The board paper prototype copies hp and speed by hand; this keeps the copy in step with the real roster data. */
describe('board-paper ROSTER matches src/core/data/characters.ts', () => {
  const byId = new Map(CHARACTERS.map((c) => [String(c.id), c]));
  it('has 24 heroes, 6 per element', () => {
    expect(ROSTER).toHaveLength(24);
    for (const el of ['fire', 'water', 'air', 'earth']) expect(ROSTER.filter((h) => h.el === el)).toHaveLength(6);
  });
  it.each(ROSTER.map((h) => [h.name, h] as const))('%s element, hp and speed', (_n, h) => {
    const c = byId.get(h.name);
    expect(String(c?.id), `${h.name} missing from CHARACTERS`).toBe(h.name);
    expect({ el: h.el, hp: h.hp, speed: h.speed }).toEqual({ el: c?.element, hp: c?.maxHealth, speed: c?.speed });
  });
});

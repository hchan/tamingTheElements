import { describe, expect, it } from 'vitest';
import { BOARD_ROSTER } from '../../src/core/board/board';
import { CHARACTERS } from '../../src/core/data/characters';

/** The board model (used by the paper runner tools/sim/board-paper.ts) copies hp and speed by hand; this keeps the copy in step with the real roster data. */
describe('BOARD_ROSTER matches src/core/data/characters.ts', () => {
  const byId = new Map(CHARACTERS.map((c) => [String(c.id), c]));
  it('has 24 heroes, 6 per element', () => {
    expect(BOARD_ROSTER).toHaveLength(24);
    for (const el of ['fire', 'water', 'air', 'earth']) expect(BOARD_ROSTER.filter((h) => h.element === el)).toHaveLength(6);
  });
  it.each(BOARD_ROSTER.map((h) => [h.id, h] as const))('%s element, hp and speed', (_n, h) => {
    const c = byId.get(h.id);
    expect(String(c?.id), `${h.id} missing from CHARACTERS`).toBe(h.id);
    expect({ el: h.element, hp: h.maxHealth, speed: h.speed }).toEqual({ el: c?.element, hp: c?.maxHealth, speed: c?.speed });
  });
});

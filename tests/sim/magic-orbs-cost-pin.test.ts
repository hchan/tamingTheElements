import { describe, expect, it } from 'vitest';
import { MAGIC_SPELLS, MagicSpell } from '../../src/core/data/arcade-magic';
import { elementalSpell } from '../../src/core/sim/magic-read';
import { CLEANSE_ORBS, elementalOrbs } from '../../src/game/hud/magic-orbs';

// Lives outside src/ so the HUD does not import core internals (depcruise core-only-via-index).
describe('magic orbs wiring', () => {
  it('orb costs mirror the core spell table', () => {
    expect(CLEANSE_ORBS * 1000).toBe(MAGIC_SPELLS[MagicSpell.Cleanse].cost);
    for (let kind = 0; kind <= 5; kind++) expect(elementalOrbs(kind) * 1000, String(kind)).toBe(MAGIC_SPELLS[elementalSpell(kind)].cost);
  });
});

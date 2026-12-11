import { MINIONS_DEFAULT, MINION_ROWS, type MinionRow } from '../../../data/arcade-minions';
import { CHARACTERS } from '../../../data/characters';
import type { SimState } from '../../state';

/**
 * The minion row of hero `id` (owner hero id -> row index in `minions`), or undefined when the hero has none (the
 * shipped state: MINIONS_DEFAULT is empty, so nothing plants a minion). Row 0 is the empty row and counts as none.
 * Kept apart from trap-minion.ts so stun.ts can read it without importing movement.ts (an import cycle).
 */
export function minionRowOf(s: SimState, id: number, minions: Readonly<Record<string, number>> = MINIONS_DEFAULT): MinionRow | undefined {
  const hero = CHARACTERS[s.defId[id] ?? 0]?.id;
  const idx = hero === undefined ? 0 : (minions[hero] ?? 0);
  return idx > 0 ? MINION_ROWS[idx] : undefined;
}

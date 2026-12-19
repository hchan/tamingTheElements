import { MAGIC_MAX, MAGIC_ORB, MAGIC_REGEN, MagicSpell, MAGIC_SPELLS } from '../../../data/arcade-magic';

/** One regen step of `ticks` game ticks, clamped to 0..MAGIC_MAX. */
export function regenStep(magic: number, ticks = 1): number {
  const next = magic + MAGIC_REGEN * ticks;
  return next > MAGIC_MAX ? MAGIC_MAX : next < 0 ? 0 : next;
}

export function canAfford(magic: number, spell: MagicSpell): boolean {
  return magic >= MAGIC_SPELLS[spell].cost;
}

/** Pool after paying for `spell`; unchanged when it cannot be afforded. */
export function spend(magic: number, spell: MagicSpell): number {
  return canAfford(magic, spell) ? magic - MAGIC_SPELLS[spell].cost : magic;
}

/** Ticks of regen until `spell` is affordable (0 when already affordable); integer ceiling. */
export function ticksToAfford(magic: number, spell: MagicSpell): number {
  const missing = MAGIC_SPELLS[spell].cost - magic;
  return missing <= 0 ? 0 : ((missing + MAGIC_REGEN - 1) / MAGIC_REGEN) | 0;
}

/** Whole orbs held. */
export function orbsOf(magic: number): number {
  return (magic / MAGIC_ORB) | 0;
}

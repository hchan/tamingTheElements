/**
 * Frozen bar-slot table (slice S3a of ideas/done/action-bar-rethink-hero-kits.md, docs/design/action-bar-hero-kits.md): every
 * action-bar box kind with its group and its hero slot(s). Exported from the core index; `src/game/hud/bar-groups.ts` reads it for
 * `groupOf` and the group order (S3b). The table is for the HUD only: the sim half (input.ts reading it) was declined.
 */
export type SlotTableKind =
  | 'ability' | 'capture' | 'swap' | 'trap' | 'elemental' | 'super' | 'guard' | 'dash' | 'weather' | 'charge' | 'cleanse' | 'run';
export type SlotTableGroup = 'hero' | 'common' | 'team';

export interface SlotTableRow {
  readonly kind: SlotTableKind;
  readonly group: SlotTableGroup;
  /** Hero slots (1..3) this kind fills; empty for a box outside the hero group. The ability kind fills two (its two abilities). */
  readonly heroSlots: readonly number[];
}

const row = (kind: SlotTableKind, group: SlotTableGroup, heroSlots: readonly number[] = []): SlotTableRow =>
  Object.freeze({ kind, group, heroSlots: Object.freeze([...heroSlots]) });

export const ARCADE_SLOT_TABLE: readonly SlotTableRow[] = Object.freeze([
  row('ability', 'hero', [1, 2]),
  row('trap', 'hero', [3]),
  row('guard', 'common'),
  row('elemental', 'common'),
  row('cleanse', 'common'),
  row('weather', 'common'),
  row('swap', 'team'),
  row('capture', 'team'),
  row('charge', 'team'),
  row('dash', 'team'),
  row('super', 'team'),
  row('run', 'team'),
]);

import { ASSIST_ENABLED, ASSIST_TABLE } from '@core/index';

type Table = typeof ASSIST_TABLE;
type Kind = Table[number]['kind'];

/** Short player-facing text per assist kind (no ruleset words). */
export const ASSIST_KIND_LABEL: Readonly<Record<Kind, string>> = {
  projectile: 'Assist: Projectile',
  antiAir: 'Assist: Anti-air',
  heal: 'Assist: Heal',
  pressure: 'Assist: Pressure',
  trap: 'Assist: Trap',
};

/** The assist type line for a hero on the team select screen; undefined while assists are off or the hero has no row. */
export function assistLabel(heroId: string, enabled: boolean = ASSIST_ENABLED, table: Table = ASSIST_TABLE): string | undefined {
  if (!enabled) return undefined;
  const found = table.find((r) => r.hero === heroId);
  return found ? ASSIST_KIND_LABEL[found.kind] : undefined;
}

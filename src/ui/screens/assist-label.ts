import { ASSIST_ENABLED, ASSIST_TABLE, ASSIST_VARIANTS, assistRowFor } from '@core/index';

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

/** Player-facing variant names, index 0 alpha (the default), 1 beta, 2 gamma. */
export const ASSIST_VARIANT_NAMES: readonly string[] = ['Alpha', 'Beta', 'Gamma'];

/** How many assist variants a hero has (0 for an unknown hero). Does not look at `ASSIST_ENABLED`; callers gate on `assistLabel`. */
export function assistVariantCount(heroId: string): number {
  return ASSIST_VARIANTS.get(heroId)?.length ?? 0;
}

/** Text for one variant, e.g. "Assist Beta: Pressure"; undefined when the hero lacks that variant. */
export function assistVariantText(heroId: string, variant: number): string | undefined {
  const r = assistRowFor(heroId, variant);
  if (!r) return undefined;
  const name = ASSIST_VARIANT_NAMES[variant] ?? String(variant + 1);
  return `Assist ${name}: ${ASSIST_KIND_LABEL[r.kind].replace('Assist: ', '')}`;
}

/** The variant after stepping `delta` (-1 or 1) from `variant`, wrapping within the hero's variants. */
export function stepAssistVariant(heroId: string, variant: number, delta: number): number {
  const n = assistVariantCount(heroId);
  return n === 0 ? 0 : (((variant + delta) % n) + n) % n;
}

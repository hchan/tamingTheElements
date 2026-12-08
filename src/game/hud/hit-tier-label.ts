/**
 * View-side words for a hit's strength tier (FUN-DESIGN 2.1: light, medium, heavy, super; the tier index is the sim's
 * `HitStrength`, passed in as a number so this file reads no sim data). Pure; for tooltips and the hit-readout, never colour alone.
 */
const TIER_WORDS = ['Light', 'Medium', 'Heavy', 'Super'] as const;

/** The tier's word; an out-of-range or fractional index is clamped to the nearest tier. */
export function hitTierWord(tier: number): string {
  const i = Number.isFinite(tier) ? Math.min(3, Math.max(0, Math.trunc(tier))) : 0;
  return TIER_WORDS[i] ?? 'Light';
}

/** One tooltip line: "Heavy hit", with the stun in seconds when given ("Heavy hit, stun 0.4s"). */
export function hitTierLine(tier: number, stunTicks?: number): string {
  const base = `${hitTierWord(tier)} hit`;
  if (stunTicks === undefined || !Number.isFinite(stunTicks) || !(stunTicks > 0)) return base;
  const tenths = Math.ceil(stunTicks / 5) / 10; // 50 ticks per second, rounded up so a running stun never reads 0.0s
  return `${base}, stun ${tenths.toFixed(1)}s`;
}

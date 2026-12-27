import { LUMINANCE_PHASE_TICKS, luminancePhaseIndexAt } from '@core/index';

/** THROWAWAY (reverted before merge): lets a picture spec pick the day phase and the ticks into its crossfade. */
export function tmpSkyTick(seed: number, gameTick: number): number {
  const o = (globalThis as { __SKY__?: { phase: number; into: number } }).__SKY__;
  if (!o) return gameTick;
  const k = ((o.phase - luminancePhaseIndexAt(0, seed) + 8) % 8) || 8;
  return k * LUMINANCE_PHASE_TICKS + o.into;
}

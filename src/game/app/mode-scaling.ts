// Separate damage/heal scaling tables for World Tour and Versus (data only, not wired into the sim).
// Values are per-mille integers (1000 = unchanged) so tuning one mode never touches the other.

export type ScalingMode = 'worldTour' | 'versus';
export type ScalingKind = 'damage' | 'heal';

export const SCALING_UNIT = 1000;

export const MODE_SCALING: Readonly<Record<ScalingMode, Readonly<Record<ScalingKind, number>>>> = {
  worldTour: { damage: 1000, heal: 1000 },
  versus: { damage: 1000, heal: 1000 },
};

/** Per-mille multiplier for a mode and kind. */
export function scalingPermille(mode: ScalingMode, kind: ScalingKind): number {
  return MODE_SCALING[mode][kind];
}

/** Scales an integer amount (floor, integer math only); negative and non-finite amounts are treated as 0. */
export function scaleAmount(mode: ScalingMode, kind: ScalingKind, amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.floor((amount * scalingPermille(mode, kind)) / SCALING_UNIT);
}

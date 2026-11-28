/**
 * Pure view-model of the stun (dizzy) bar under the health bar (ideas/in-progress/sf-stun-dizzy-bar.md).
 * The sim has no stun meter yet, so this is written against a small reader interface; no DOM, no Phaser.
 */
export interface StunMeterReading {
  /** Current meter value, integer, 0..max. */
  readonly value: number;
  /** Meter size at which the fighter goes dizzy; must be above 0. */
  readonly max: number;
  /** Ticks of dizzy left; above 0 while dizzy. */
  readonly dizzyTicks: number;
  /** Total length of the dizzy state in ticks (for the drain fill). */
  readonly dizzyTotalTicks: number;
}

export type StunBarState = 'hidden' | 'building' | 'warning' | 'dizzy';

export interface StunBarView {
  readonly state: StunBarState;
  /** Fill, 0..1. While dizzy it drains from 1 to 0. */
  readonly fill: number;
  /** Short player-facing label; empty when hidden. */
  readonly label: string;
}

/** Fill at or above this shows the warning state. */
export const STUN_WARNING_FRACTION = 0.75;

const clamp01 = (n: number): number => (n < 0 ? 0 : n > 1 ? 1 : n);

export function stunBarView(r: StunMeterReading): StunBarView {
  if (r.dizzyTicks > 0) {
    const fill = r.dizzyTotalTicks > 0 ? clamp01(r.dizzyTicks / r.dizzyTotalTicks) : 1;
    return { state: 'dizzy', fill, label: 'Dizzy' };
  }
  if (r.max <= 0 || r.value <= 0) return { state: 'hidden', fill: 0, label: '' };
  const fill = clamp01(r.value / r.max);
  return fill >= STUN_WARNING_FRACTION
    ? { state: 'warning', fill, label: 'Rattled' }
    : { state: 'building', fill, label: 'Shaken' };
}

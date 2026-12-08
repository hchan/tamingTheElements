import { buffRemaining, GIANT_HURTBOX_CAP_PM, GIANT_SCALE_PM } from '../app/gem-powerups';

/**
 * Giant power-up ring geometry (G4 prep, ideas/brainstorm/element-gems-g4.md). Pure and view-only: no Phaser, no sim state, no RNG,
 * no trig (the pulse is a triangle wave). Not drawn or mounted yet. The ring hugs the grown fighter: half the longer box side at the
 * hurtbox-capped Giant scale, so it never reaches past the cap. The pulse only pulls the ring inward. Reduced motion holds one
 * steady ring, tick-independent.
 */
export interface GiantRing {
  /** Ring radius in px. */
  readonly radius: number;
  readonly alpha: number;
  /** Pulse phase 0..1 (triangle wave source), 0 when reduced. */
  readonly phase: number;
  /** Remaining buff fraction 0..1 (buffRemaining), for the ring drain. */
  readonly draining: number;
}

/** Pulse period in ticks, inward pulse depth in px, alpha range. */
export const GIANT_RING_PERIOD = 50;
export const GIANT_RING_PULSE_PX = 3;
export const GIANT_RING_ALPHA_MIN = 0.45;
export const GIANT_RING_ALPHA_MAX = 0.8;
export const GIANT_RING_STILL_ALPHA = 0.6;

/** Scale actually applied to the ring: the Giant scale, held to the hurtbox cap. */
export const GIANT_RING_SCALE_PM = Math.min(GIANT_SCALE_PM, GIANT_HURTBOX_CAP_PM);

/** Largest radius the ring can have for a box (the cap). */
export function giantRingMaxRadius(boxW: number, boxH: number): number {
  return (Math.max(boxW, boxH) * GIANT_RING_SCALE_PM) / 2000;
}

/** Ring for this tick, or null once the buff is over (nowTick >= untilTick). */
export function giantRing(boxW: number, boxH: number, untilTick: number, nowTick: number, reducedMotion: boolean): GiantRing | null {
  if (nowTick >= untilTick) return null;
  const max = giantRingMaxRadius(boxW, boxH);
  const draining = buffRemaining(untilTick, nowTick);
  if (reducedMotion) return { radius: max, alpha: GIANT_RING_STILL_ALPHA, phase: 0, draining };
  const phase = (((nowTick % GIANT_RING_PERIOD) + GIANT_RING_PERIOD) % GIANT_RING_PERIOD) / GIANT_RING_PERIOD;
  const tri = phase < 0.5 ? phase * 2 : 2 - phase * 2;
  return {
    radius: max - GIANT_RING_PULSE_PX * tri,
    alpha: GIANT_RING_ALPHA_MIN + (GIANT_RING_ALPHA_MAX - GIANT_RING_ALPHA_MIN) * tri,
    phase,
    draining,
  };
}

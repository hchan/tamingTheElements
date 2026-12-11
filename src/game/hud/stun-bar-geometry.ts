import type { StunBarView } from '../app/stun-bar-model';
import { HC_COLORS, dashSegments, mainBar, sideOffset } from './bars';

/**
 * Pure geometry and paint of the stun (dizzy) bar under the health bar (docs/design/stun-meter.md).
 * Not mounted yet: the sim has no stun meter. One constants block owns the size.
 */
export const STUN_BAR = {
  /** Bar thickness in px; small enough to fit between the main bar and the first bench avatar (HUD y 20). */
  thickness: 3,
  /** Gap in px between the main bar's lower edge and the stun bar. */
  gap: 1,
  /** Dash on/off lengths for the warning fill. */
  warningDash: [8, 4] as readonly [number, number],
  /** Dizzy pulse: period in ticks and alpha range. */
  pulsePeriodTicks: 25,
  pulseMinAlpha: 0.45,
} as const;

export interface StunBarRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** Fill is anchored at the right end and drains toward the left (team 1, as the main bar). */
  readonly mirror: boolean;
}

/** A thin bar directly under the team's main health bar, same length and ends. */
export function stunBarGeometry(team: number): StunBarRect {
  const bar = mainBar(sideOffset(team));
  return {
    x: bar.minX,
    y: bar.y + bar.lineMax / 2 + STUN_BAR.gap,
    width: bar.maxX - bar.minX,
    height: STUN_BAR.thickness,
    mirror: team !== 0,
  };
}

export type StunBarPattern = 'solid' | 'dashed' | 'pulse';

export interface StunBarPaint {
  /** Fill length in px along the track. */
  readonly width: number;
  readonly color: number;
  /** Not colour alone: building is solid, warning dashed, dizzy a full-height pulsing fill. */
  readonly pattern: StunBarPattern;
  /** Dash on/off in px for `dashed`, else null. */
  readonly dash: readonly [number, number] | null;
}

const COLORS = { building: 0xb08a3c, warning: 0xd9792b, dizzy: 0xc9302c } as const;

/** What to draw for a view; null when hidden. */
export function stunBarPaint(view: StunBarView, highContrast: boolean): StunBarPaint | null {
  if (view.state === 'hidden') return null;
  const width = Math.round(stunBarGeometry(0).width * Math.min(1, Math.max(0, view.fill)));
  const hc = { building: HC_COLORS.healthy, warning: HC_COLORS.hurt, dizzy: HC_COLORS.critical };
  const color = (highContrast ? hc : COLORS)[view.state];
  if (view.state === 'warning') return { width, color, pattern: 'dashed', dash: STUN_BAR.warningDash };
  if (view.state === 'dizzy') return { width, color, pattern: 'pulse', dash: null };
  return { width, color, pattern: 'solid', dash: null };
}

/** Pulse alpha for the dizzy state at a tick: a triangle wave between `pulseMinAlpha` and 1. */
export function stunPulseAlpha(tick: number): number {
  const p = STUN_BAR.pulsePeriodTicks;
  const phase = ((tick % p) + p) % p;
  const tri = phase < p / 2 ? phase / (p / 2) : (p - phase) / (p / 2);
  return STUN_BAR.pulseMinAlpha + (1 - STUN_BAR.pulseMinAlpha) * tri;
}

/** Dash segments of a paint's fill, x from the track's left end (solid and pulse give one segment). */
export function stunFillSegments(paint: StunBarPaint): [number, number][] {
  return dashSegments(0, paint.width, paint.dash);
}


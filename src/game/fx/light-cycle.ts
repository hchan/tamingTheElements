import { LUMINANCE_PHASES, LUMINANCE_PHASE_TICKS, luminancePhaseIndexAt, type LuminancePhase } from '@core/index';

/**
 * Pure day/night schedule of the match sky (slice A of archon-light-dark-cycle). View only: `(seed, tick) -> { phase, blend }`,
 * stateless per call, so replays, rewind and spectators look identical. Integer maths only (no Math.random, no Date); it has no
 * gameplay effect and is not sim state. With LUMINANCE_SIM_ON the sky follows the sim's seeded day phase instead
 * (`phaseDarkness`). No Phaser, no DOM.
 */

export type LightPhase = 'day' | 'night';

/** One half cycle (day or night) is 30 s at 50 Hz, so a full day and night is about 60 s, starting at day. */
export const HALF_CYCLE_TICKS = 1500;
/** The tint eases into a new phase over 3 s. */
export const LIGHT_CROSSFADE_TICKS = 150;
export const LIGHT_BLEND_FULL = 1000;

export interface LightSample {
  readonly phase: LightPhase;
  /** 0..LIGHT_BLEND_FULL: progress through the crossfade into `phase`; full once settled and for the opening day. */
  readonly blend: number;
}

/** The phase at `tick`. `seed` is accepted so the schedule can be seeded later; the cycle is the same for every match today. */
export function lightPhaseAt(_seed: number, tick: number): LightSample {
  const t = tick > 0 ? Math.floor(tick) : 0;
  const half = Math.floor(t / HALF_CYCLE_TICKS);
  const into = t - half * HALF_CYCLE_TICKS;
  const phase: LightPhase = half % 2 === 0 ? 'day' : 'night';
  if (half === 0 || into >= LIGHT_CROSSFADE_TICKS) return { phase, blend: LIGHT_BLEND_FULL };
  return { phase, blend: Math.floor((into * LIGHT_BLEND_FULL) / LIGHT_CROSSFADE_TICKS) };
}

/** How dark the sky is, 0 (full day) .. LIGHT_BLEND_FULL (full night). Reduced motion shows the settled phase, no easing. */
export function darkness(s: LightSample, reducedMotion: boolean): number {
  const b = reducedMotion ? LIGHT_BLEND_FULL : s.blend;
  return s.phase === 'night' ? b : LIGHT_BLEND_FULL - b;
}

/** How dark each seeded day phase's sky is, on the same day-to-night tint line. */
export const PHASE_DARKNESS: Readonly<Record<LuminancePhase, number>> = {
  dawn: 450, morning: 150, noon: 0, afternoon: 200, dusk: 600, evening: 800, midnight: 1000, smallHours: 900,
};

/**
 * Sky darkness under the seeded day phase: the phase the sim uses at `gameTick` (not the view tick) of the match with `seed`,
 * eased in from the phase before over LIGHT_CROSSFADE_TICKS (not for the opening phase, nor with reduced motion).
 */
export function phaseDarkness(seed: number, gameTick: number, reducedMotion: boolean): number {
  const at = (t: number): number => PHASE_DARKNESS[LUMINANCE_PHASES[luminancePhaseIndexAt(t, seed)] ?? 'dawn'];
  const to = at(gameTick);
  const into = gameTick % LUMINANCE_PHASE_TICKS;
  if (reducedMotion || gameTick < LUMINANCE_PHASE_TICKS || into >= LIGHT_CROSSFADE_TICKS) return to;
  const from = at(gameTick - LUMINANCE_PHASE_TICKS);
  return from + Math.floor(((to - from) * into) / LIGHT_CROSSFADE_TICKS);
}

/** Day and night tint colours and the alpha each reaches (night is the stronger one). */
const DAY_TINT = { color: 0xffe2a8, alpha: 0.05 } as const;
const NIGHT_TINT = { color: 0x0c1440, alpha: 0.32 } as const;

/** The mixed tint at `dark` (0..1000). */
export function lightTint(dark: number): { color: number; alpha: number } {
  const mix = (a: number, b: number): number => Math.floor((a * (LIGHT_BLEND_FULL - dark) + b * dark) / LIGHT_BLEND_FULL);
  const ch = (shift: number): number => mix((DAY_TINT.color >> shift) & 255, (NIGHT_TINT.color >> shift) & 255);
  return {
    color: (ch(16) << 16) | (ch(8) << 8) | ch(0),
    alpha: (DAY_TINT.alpha * (LIGHT_BLEND_FULL - dark) + NIGHT_TINT.alpha * dark) / LIGHT_BLEND_FULL,
  };
}

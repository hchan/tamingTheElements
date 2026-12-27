import { LUMINANCE_PHASES, LUMINANCE_PHASE_TICKS, luminancePhaseIndexAt, type LuminancePhase } from '@core/index';

/**
 * Pure day/night schedule of the match sky (slice A of archon-light-dark-cycle). View only: `(seed, tick) -> { phase, blend }`,
 * stateless per call, so replays, rewind and spectators look identical. Integer maths only (no Math.random, no Date); it has no
 * gameplay effect and is not sim state. With LUMINANCE_SIM_ON the sky follows the sim's seeded day phase instead
 * (`phaseTint`). No Phaser, no DOM.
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

export interface SkyTint {
  readonly color: number;
  readonly alpha: number;
}

/** Day and night tint colours and the alpha each reaches (night is the stronger one). */
const DAY_TINT: SkyTint = { color: 0xffe2a8, alpha: 0.05 };
const NIGHT_TINT: SkyTint = { color: 0x0c1440, alpha: 0.32 };

/** `a` mixed `n` of `of` of the way to `b`, channel by channel. */
function mixTint(a: SkyTint, b: SkyTint, n: number, of: number): SkyTint {
  const mix = (x: number, y: number): number => Math.floor((x * (of - n) + y * n) / of);
  const ch = (shift: number): number => mix((a.color >> shift) & 255, (b.color >> shift) & 255);
  return { color: (ch(16) << 16) | (ch(8) << 8) | ch(0), alpha: (a.alpha * (of - n) + b.alpha * n) / of };
}

/** The mixed day / night tint at `dark` (0..1000). */
export function lightTint(dark: number): SkyTint {
  return mixTint(DAY_TINT, NIGHT_TINT, dark, LIGHT_BLEND_FULL);
}

/**
 * One hue per seeded day phase, so the eight read apart over the arena floor (one day-to-night line left the four day phases
 * looking the same). None is stronger than the night tint, and midnight stays the night tint itself.
 */
export const PHASE_TINTS: Readonly<Record<LuminancePhase, SkyTint>> = {
  dawn: { color: 0xd8648c, alpha: 0.2 }, // rose
  morning: { color: 0xf0f070, alpha: 0.1 }, // pale lemon
  noon: { color: 0xfff4dc, alpha: 0.04 }, // nearly clear
  afternoon: { color: 0xff8410, alpha: 0.14 }, // amber
  dusk: { color: 0xb02c38, alpha: 0.28 }, // crimson
  evening: { color: 0x54208a, alpha: 0.28 }, // violet
  midnight: NIGHT_TINT, // navy
  smallHours: { color: 0x04404c, alpha: 0.32 }, // teal
};

/**
 * Sky tint under the seeded day phase: the phase the sim uses at `gameTick` (not the view tick) of the match with `seed`,
 * eased in from the phase before over LIGHT_CROSSFADE_TICKS (not for the opening phase, nor with reduced motion).
 */
export function phaseTint(seed: number, gameTick: number, reducedMotion: boolean): SkyTint {
  const at = (t: number): SkyTint => PHASE_TINTS[LUMINANCE_PHASES[luminancePhaseIndexAt(t, seed)] ?? 'dawn'];
  const to = at(gameTick);
  const into = gameTick % LUMINANCE_PHASE_TICKS;
  if (reducedMotion || gameTick < LUMINANCE_PHASE_TICKS || into >= LIGHT_CROSSFADE_TICKS) return to;
  return mixTint(at(gameTick - LUMINANCE_PHASE_TICKS), to, into, LIGHT_CROSSFADE_TICKS);
}

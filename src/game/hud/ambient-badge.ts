import { BLEND_FULL, type AmbientSample, type AmbientState } from '../fx/ambient-weather';
import type { LightPhase, LightSample } from '../fx/light-cycle';
import type { Announcement } from '../a11y/announcer';

/**
 * Pure model of the ambient sky badge, announcer line and their rules (weather D5, design note decision 9). The badge is
 * distinct from the cast weather badge: it reads "SKY <word>" (no seconds, the sky is not on a timer a player controls),
 * and it yields to the cast badge while a cast weather is up. Reduced motion keeps it static (no fade). No Phaser, no DOM;
 * the Phaser view and its wiring are in `fx/weather-paint.ts` (ideas/done/weather-d5-badge-wiring.md).
 */

/** Badge word per non-clear state. */
export const AMBIENT_WORDS: Readonly<Record<Exclude<AmbientState, 'clear'>, string>> = {
  heatHaze: 'HEAT HAZE', ashFall: 'ASH FALL', rain: 'RAIN', storm: 'STORM', fog: 'FOG',
  dust: 'DUST', sandstorm: 'SANDSTORM', wind: 'WIND', lightning: 'LIGHTNING',
};

/** Announcer line per state, spoken when the sky changes into it. */
export const AMBIENT_LINES: Readonly<Record<AmbientState, string>> = {
  clear: 'The sky clears.',
  heatHaze: 'Heat haze shimmers over the arena.',
  ashFall: 'Ash begins to fall.',
  rain: 'Rain sets in.',
  storm: 'A storm rolls in.',
  fog: 'Fog drifts across the arena.',
  dust: 'Dust blows across the arena.',
  sandstorm: 'A sandstorm rises.',
  wind: 'The wind picks up.',
  lightning: 'Lightning crackles overhead.',
};

interface AmbientBadge {
  readonly state: Exclude<AmbientState, 'clear'>;
  readonly label: string;
  /** 0..1; 1 always under reduced motion. */
  readonly alpha: number;
}

/** The states the sim acts on (src/core/data/ambient-effects.ts): rain shortens burning, wind pushes shots. */
const EFFECT_STATES: ReadonlySet<AmbientState> = new Set(['rain', 'wind']);

/**
 * The state the badge names: the new one from the crossfade's midpoint, the old one before it. A change to or from a state
 * that acts on the fight is named at once, as the sim starts and stops the effect when the crossfade starts.
 */
function shown(s: AmbientSample): AmbientState {
  if (EFFECT_STATES.has(s.state) || EFFECT_STATES.has(s.prev)) return s.state;
  return s.blend * 2 >= BLEND_FULL ? s.state : s.prev;
}

/** The badge to draw, or undefined on clear or while a cast weather (`castActive`) owns the badge slot. */
export function ambientBadge(s: AmbientSample, castActive: boolean, reducedMotion: boolean): AmbientBadge | undefined {
  if (castActive) return undefined;
  const st = shown(s);
  if (st === 'clear') return undefined;
  // Fade in with the crossfade when entering a state; static (full) under reduced motion or when leaving one.
  const entering = s.state !== s.prev && st === s.state;
  const alpha = reducedMotion || !entering ? 1 : 0.5 + s.blend / (2 * BLEND_FULL);
  return { state: st, label: `SKY ${AMBIENT_WORDS[st]}`, alpha };
}

/** A stateful change detector: feed each sampled state, get a line only when it differs from the last one (and none for an opening clear). */
export function ambientAnnouncer(): (state: AmbientState) => Announcement | undefined {
  let last: AmbientState = 'clear';
  return (state) => {
    if (state === last) return undefined;
    last = state;
    return { key: 'ambient', text: AMBIENT_LINES[state], important: false, low: true };
  };
}

/** What the Hud does with the sky each frame: the badge to draw and, on a change of state, the line to speak. */
interface AmbientHudFrame {
  readonly badge: AmbientBadge | undefined;
  readonly line: Announcement | undefined;
}

/** Badge plus announcer in one stateful step (weather D5 wiring). A cast weather hides the badge and holds the announcer, so a change under it is spoken once the cast ends. */
export function ambientHud(): (s: AmbientSample | undefined, castActive: boolean, reducedMotion: boolean) => AmbientHudFrame {
  const announce = ambientAnnouncer();
  return (s, castActive, reducedMotion) => {
    if (!s) return { badge: undefined, line: undefined };
    return { badge: ambientBadge(s, castActive, reducedMotion), line: castActive ? undefined : announce(s.state) };
  };
}

/** Badge word and announcer line per light phase (slice A of archon-light-dark-cycle). */
const LIGHT_WORDS: Readonly<Record<LightPhase, string>> = { day: 'DAY', night: 'NIGHT' };
export const LIGHT_LINES: Readonly<Record<LightPhase, string>> = { day: 'Day breaks over the arena.', night: 'Night falls over the arena.' };

/** The light badge: the phase named from the crossfade's midpoint on (the old one before it); static under reduced motion. */
export function lightBadge(s: LightSample, castActive: boolean, reducedMotion: boolean): { label: string; alpha: number } | undefined {
  if (castActive) return undefined;
  const settled = reducedMotion || s.blend * 2 >= 1000;
  const phase: LightPhase = settled ? s.phase : s.phase === 'day' ? 'night' : 'day';
  return { label: LIGHT_WORDS[phase], alpha: 1 };
}

/** Speaks each flip of the phase; none for the opening day. */
export function lightAnnouncer(): (phase: LightPhase) => Announcement | undefined {
  let last: LightPhase = 'day';
  return (phase) => {
    if (phase === last) return undefined;
    last = phase;
    return { key: 'light', text: LIGHT_LINES[phase], important: false, low: true };
  };
}

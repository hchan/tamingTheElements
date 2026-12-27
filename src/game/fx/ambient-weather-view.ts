import type Phaser from 'phaser';
import type { Element, RenderView } from '@core/index';
import { LUMINANCE_SIM_ON, arcadePlayfield } from '@core/index';
import { emittersFrozen } from './weather-particles';
import { STAGE_ELEMENTS } from './terrain-fx';
import { LOGICAL_HEIGHT } from '../boot/viewport';
import { overlayLayers, overlayStateFor } from './ambient-overlays';
import { setAmbientOverlay } from './ambient-overlays-view';
import { createWeatherParticles } from './weather-particles-view';
import { SKY_TINTS, TICK_MS } from './weather-fx';
import { darkness, lightPhaseAt, lightTint, phaseDarkness, type LightSample } from './light-cycle';
import { AMBIENT_STATES, BLEND_FULL, CROSSFADE_TICKS, sampleAmbient, type AmbientSim, type AmbientSample, type AmbientState } from './ambient-weather';

/**
 * Phaser side of the ambient (stage-driven) sky weather, brief D1 of dynamic-weather-during-match: mounts the pure schedule
 * `ambient-weather.ts` in the Arena. Each frame it samples `(stage, seed, view.tick)` and draws a sky tint and the grim
 * particle layers of the stage's weather kind, crossfaded over 3 s. A cast weather wins: the ambient fades to nothing while
 * `RenderView.arcade().weather` is up and fades back in when it ends (the schedule's clock keeps running meanwhile).
 * Reduced motion shows the current state as a still tint with no particles and no crossfade. View only: reads the view,
 * writes no sim state. Own lazy chunk, mounted with the Arcade views.
 */

/** Stage element to the existing weather particle kind (1 Sun/fire .. 4 Gale/air). */
export const STAGE_KIND: Readonly<Record<Element, number>> = { fire: 1, water: 2, earth: 3, air: 4, void: 0 };
/** RenderArcade.stage 1..4 to its element. */
const STAGES: readonly Element[] = STAGE_ELEMENTS;
/** How strongly each state shows, per mille: the stage's weather kind is shared, so states differ by intensity for now. */
export const STATE_INTENSITY: Readonly<Record<AmbientState, number>> = {
  clear: 0, heatHaze: 500, ashFall: 800, rain: 600, storm: 1000, fog: 400, dust: 500, sandstorm: 1000, wind: 600, lightning: 900,
};
/** Ambient is lighter than a cast: its tint and particles top out at this share of the cast weather's. */
const AMBIENT_SHARE = 0.6;
/** Under the cast weather's sky tint (-0.75). */
const SKY_DEPTH = -0.76;
/** The day/night tint sits just under the ambient tint. */
const LIGHT_DEPTH = -0.77;
const TALL_EXTRA = 2000;

/**
 * The stage-kind particle layers (the cast weather's presets) to run beside the overlay: none while the per-state overlay is
 * drawing layers itself, since rain, sandstorm, wind and the shared haze/embers/splash layers are the same presets and would
 * spawn twice. The sky tint is unaffected.
 */
export function stageParticleKind(kind: number, weight: number, overlay: AmbientState, reduced: boolean): number {
  return weight > 0 && overlayLayers(overlay, reduced).length === 0 ? kind : 0;
}

/** Ambient strength 0..1 of `s` before the cast duck: intensity of `prev` and `state` mixed by the crossfade blend. */
export function ambientWeight(s: AmbientSample, reduced: boolean): number {
  if (reduced) return STATE_INTENSITY[s.state] / BLEND_FULL;
  const b = s.blend;
  return ((BLEND_FULL - b) * STATE_INTENSITY[s.prev] + b * STATE_INTENSITY[s.state]) / (BLEND_FULL * BLEND_FULL);
}

/**
 * The cast duck: 1000 (ambient fully on) down to 0 while a cast weather is up, linear over CROSSFADE_TICKS each way, advanced
 * by the ticks that passed. A tick that goes backward (rewind or a new match) snaps to the target, so a given tick sequence
 * always gives the same output.
 */
export class CastDuck {
  private level = BLEND_FULL;
  private last = Number.NaN;

  step(tick: number, castActive: boolean, reduced: boolean): number {
    const target = castActive ? 0 : BLEND_FULL;
    const dt = tick - this.last;
    this.last = tick;
    if (reduced || !(dt >= 0)) this.level = target;
    else {
      const d = Math.ceil((dt * BLEND_FULL) / CROSSFADE_TICKS);
      this.level = target > this.level ? Math.min(target, this.level + d) : Math.max(target, this.level - d);
    }
    return this.level;
  }
}

/** Phase fade: the whole ambient layer eases in when a match starts and out when the Arcade view ends (ms, wall clock). */
export const PHASE_FADE_MS = 1000;

/**
 * View-only master fade 0..BLEND_FULL between phases: rises while the ambient is active (match start), falls when it is not
 * (phase end, void stage), `dtMs` per frame. Reduced motion snaps to the target; a bad dt also snaps.
 */
export class PhaseFade {
  private level = 0;

  step(dtMs: number, active: boolean, reduced: boolean): number {
    const target = active ? BLEND_FULL : 0;
    if (reduced || !(dtMs >= 0)) this.level = target;
    else {
      const d = Math.ceil((dtMs * BLEND_FULL) / PHASE_FADE_MS);
      this.level = target > this.level ? Math.min(target, this.level + d) : Math.max(target, this.level - d);
    }
    return this.level;
  }
}

interface AmbientViewState {
  /** The ambient state sampled, its crossfade blend and the cast duck (per mille), the resulting strength 0..1, tint alpha, emitters. */
  readonly state: AmbientState;
  /** The state being crossfaded away from (the badge names it before the blend's midpoint). */
  readonly prev: AmbientState;
  readonly blend: number;
  readonly duck: number;
  readonly weight: number;
  readonly tint: number;
  readonly emitters: number;
  /**
   * The day/night sample and the tint alpha drawn (0 outside the arcade views); presentation only. No sample while the seeded
   * day phase drives the tint, so the DAY / NIGHT badge and lines stay away (the day-phase chip names the phase).
   */
  readonly light: LightSample | undefined;
  readonly lightAlpha: number;
}

const states = new WeakMap<Phaser.Scene, () => AmbientViewState>();

/** The ambient view's last frame in `arena` (test probe), or undefined before it mounts or after teardown. */
export function ambientState(arena: Phaser.Scene): AmbientViewState | undefined {
  return states.get(arena)?.();
}

export function mountAmbientWeatherView(
  arena: Phaser.Scene, view: RenderView, seed: number, reduced: () => boolean, sim?: () => AmbientSim | undefined,
  dayPhase: boolean = LUMINANCE_SIM_ON,
): void {
  const sky = arena.add.graphics().setDepth(SKY_DEPTH);
  const lightSky = arena.add.graphics().setDepth(LIGHT_DEPTH);
  let lightKey = '';
  let light: LightSample | undefined;
  let lightAlpha = 0;
  const wp = createWeatherParticles(arena);
  const duck = new CastDuck();
  const fade = new PhaseFade();
  let held: { kind: number; base: number } | undefined;
  let drawnTick = view.tick;
  let sub = 0;
  let last: Omit<AmbientViewState, 'emitters' | 'light' | 'lightAlpha'> = { state: 'clear', prev: 'clear', blend: BLEND_FULL, duck: BLEND_FULL, weight: 0, tint: 0 };
  let lastKey = '';
  let overlay: AmbientState = 'clear';
  // Edge-triggered so a manual set (tests) holds until the schedule's own state changes; retried until the overlay mounts.
  const drive = (next: AmbientState): void => {
    if (next !== overlay && setAmbientOverlay(arena, next)) overlay = next;
  };

  const draw = (_time: number, delta: number): void => {
    const tick = view.tick;
    if (drawnTick !== tick) sub = 0;
    else sub = Math.min(TICK_MS - 1, sub + delta);
    drawnTick = tick;
    const ar = view.arcade();
    const element = STAGES[(ar?.stage ?? 0) - 1];
    const r = reduced();
    const active = !!ar && !!element && AMBIENT_STATES[element].length > 0;
    const f = fade.step(delta, active, r);
    // Day/night tint: every match with an arcade view, whatever the stage; a cast weather does not hide it.
    light = ar && !dayPhase ? lightPhaseAt(seed, tick) : undefined;
    let dark: number | undefined;
    if (ar && dayPhase) dark = phaseDarkness(seed, ar.gameTick, r);
    else if (light) dark = darkness(light, r);
    const lt = dark === undefined ? { color: 0, alpha: 0 } : lightTint(dark);
    lightAlpha = lt.alpha;
    const lk = dark === undefined ? '' : `${String(lt.color)}:${lt.alpha.toFixed(4)}`;
    if (lk !== lightKey) {
      lightKey = lk;
      lightSky.clear();
      if (dark !== undefined) lightSky.fillStyle(lt.color, lt.alpha).fillRect(0, -TALL_EXTRA, arcadePlayfield().w, LOGICAL_HEIGHT + 2 * TALL_EXTRA);
    }
    let s: AmbientSample = { state: 'clear', prev: 'clear', blend: BLEND_FULL };
    let d = BLEND_FULL;
    if (ar && element && active) {
      s = sampleAmbient(element, seed, tick, sim?.());
      d = duck.step(tick, ar.weather !== 0, r);
      held = { kind: STAGE_KIND[element], base: (ambientWeight(s, r) * d) / BLEND_FULL };
    } else if (f === 0 || !held) {
      held = undefined;
      drive('clear');
      if (lastKey !== '') {
        sky.clear();
        wp.set(0, r, 0);
        lastKey = '';
      }
      return;
    }
    // Per-state layers (fog bank, storm rain, ash, lightning...) follow the schedule; the cast weather and phase end clear them.
    drive(overlayStateFor(s, d, active));
    // Inactive but still fading out: keep drawing the last kind at its last strength times the falling master fade.
    const kind = held.kind;
    const weight = (held.base * f) / BLEND_FULL;
    const tintDef = SKY_TINTS[kind - 1] ?? SKY_TINTS[0];
    const tint = weight * AMBIENT_SHARE * tintDef[1];
    last = { state: s.state, prev: s.prev, blend: s.blend, duck: d, weight, tint };
    wp.set(stageParticleKind(kind, weight, overlay, r), r, arcadePlayfield().w);
    wp.setFade(weight * AMBIENT_SHARE);
    wp.setFrozen(emittersFrozen(sub, TICK_MS));
    const key = `${String(kind)}:${tint.toFixed(4)}`;
    if (key === lastKey) return;
    lastKey = key;
    sky.clear().fillStyle(tintDef[0], tint).fillRect(0, -TALL_EXTRA, arcadePlayfield().w, LOGICAL_HEIGHT + 2 * TALL_EXTRA);
  };

  const off = (): void => {
    arena.events.off('postupdate', draw).off('shutdown', off).off('destroy', off);
    states.delete(arena);
    setAmbientOverlay(arena, 'clear');
    wp.destroy();
    sky.destroy();
    lightSky.destroy();
  };
  arena.events.on('postupdate', draw);
  arena.events.once('shutdown', off).once('destroy', off);
  states.set(arena, () => ({ ...last, emitters: wp.count(), light, lightAlpha }));
}

import { LAYERS, AMBIENT_LAYERS, type WeatherLayer } from './weather-particles';
import { FlashGate } from './flash-gate';
import { actsOnTheFight, namedState, type AmbientSample, type AmbientState } from './ambient-weather';
import { fmix32 } from './int-hash';

/**
 * Pure rules of the ambient sky overlays (weather-d2-overlays-view, design note D2): which particle layers each ambient
 * state draws, and the lightning strike schedule. View only, no Phaser, no sim state. Rain, dust, sandstorm and wind
 * reuse the cast weather's layers by reference (same textures and presets); fog, storm rain, heat shimmer, ash fall and dust are the
 * additive `AMBIENT_LAYERS`. Lightning is an event inside a state: one strike per window at most, every strike goes
 * through `FlashGate`, and reduced motion gets no layers and no flash (decision 8).
 */

type Layers = readonly WeatherLayer[];
const pick = (from: Layers, ...ids: string[]): Layers => from.filter((l) => ids.includes(l.id));
const cast = (i: number): Layers => (LAYERS as readonly Layers[])[i] ?? [];

/**
 * Layers per non-clear ambient state; `clear` has none. Getters, not values: the weather-view chunk (weather-particles) and this
 * module sit in an import cycle (weather-view -> ambient-weather-view -> ambient-overlays-view -> weather-view), so reading `LAYERS`
 * at module load threw "not iterable" in the built game and the whole Arcade HUD never became ready (arena-views-ready-stays-false).
 */
export const OVERLAY_LAYERS: Readonly<Record<AmbientState, Layers>> = {
  clear: [],
  get heatHaze() { return [AMBIENT_LAYERS.heatShimmer, ...pick(cast(0), 'sunHaze')]; },
  get ashFall() { return [AMBIENT_LAYERS.ashPall, AMBIENT_LAYERS.ashFlakes, ...pick(cast(0), 'embers')]; },
  get rain() { return cast(1); },
  get storm() { return [AMBIENT_LAYERS.stormRain, ...pick(cast(1), 'rainFog', 'splash')]; },
  get fog() { return [AMBIENT_LAYERS.fogBank, AMBIENT_LAYERS.fogDrift]; },
  get dust() { return [AMBIENT_LAYERS.dustVeil, AMBIENT_LAYERS.dustMotes]; },
  get sandstorm() { return cast(2); },
  get wind() { return cast(3); },
  // Dry lightning: wind-blown haze and dust only, no rain.
  get lightning() { return pick(cast(3), 'windHaze', 'windDust'); },
};

/** Layers to run for `state`; none under reduced motion. */
export function overlayLayers(state: AmbientState, reduced: boolean): readonly WeatherLayer[] {
  return reduced ? [] : OVERLAY_LAYERS[state];
}

/** States whose weather has lightning strikes. */
export function hasLightning(state: AmbientState): boolean {
  return state === 'storm' || state === 'lightning';
}

/** One strike window: at most one strike per window, so strikes are at least a few seconds apart (50 Hz ticks). */
export const STRIKE_WINDOW_TICKS = 250;
/** A flash lasts this many ticks (120 ms) and fades linearly; peak alpha of the white wash. */
export const FLASH_TICKS = 6;
export const FLASH_PEAK = 0.3;

function mix(seed: number, n: number): number {
  const h = (seed ^ Math.imul(n + 1, 0x9e3779b1)) | 0;
  return fmix32(h);
}

/** Strike tick inside window `w` for `seed`, or -1 when that window has none (about 2 windows in 3 do). */
export function strikeTick(seed: number, w: number): number {
  const h = mix(seed, w);
  if (h % 3 === 0) return -1;
  return w * STRIKE_WINDOW_TICKS + 20 + ((h >>> 8) % (STRIKE_WINDOW_TICKS - 40));
}

/** Flash alpha `since` ticks after a strike (0 outside the flash). */
export function flashAlpha(since: number): number {
  return since < 0 || since >= FLASH_TICKS ? 0 : FLASH_PEAK * (1 - since / FLASH_TICKS);
}

/** Per-scene lightning: reads the view tick, lets each strike through the FlashGate once. */
export class Lightning {
  private readonly gate = new FlashGate();
  private active = -1;
  private allowed = false;
  /** Strikes drawn and strikes the gate refused (test probe). */
  shown = 0;
  refused = 0;

  /** Flash alpha at view `tick` for a weather in `state`; 0 when it has no lightning or motion is reduced. */
  alpha(seed: number, state: AmbientState, tick: number, reduced: boolean): number {
    if (reduced || !hasLightning(state) || tick < 0) return 0;
    const s = strikeTick(seed, Math.floor(tick / STRIKE_WINDOW_TICKS));
    if (s < 0 || tick < s || tick >= s + FLASH_TICKS) return 0;
    if (this.active !== s) {
      this.active = s;
      this.allowed = this.gate.allow(0, s);
      if (this.allowed) this.shown++;
      else this.refused++;
    }
    return this.allowed ? flashAlpha(tick - s) : 0;
  }
}

/**
 * The state whose overlay layers run for an ambient sample; `clear` while the ambient is off. A fade in from a clear sky
 * runs the coming state's own layers from its start. Rain and wind otherwise change with the SKY badge (and the sim), and
 * leave and return with a called weather (`cast`). The others change at the crossfade's midpoint and yield while the cast
 * `duck` is under half. Drives `setAmbientOverlay`.
 */
export function overlayStateFor(s: AmbientSample, duck: number, on: boolean, cast: boolean = duck < 500): AmbientState {
  if (!on) return 'clear';
  const next = s.prev === 'clear' ? s.state : namedState(s);
  return (actsOnTheFight(next) ? cast : duck < 500) ? 'clear' : next;
}

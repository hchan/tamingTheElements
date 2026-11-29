import { LAYERS, AMBIENT_LAYERS, type WeatherLayer } from './weather-particles';
import { FlashGate } from './flash-gate';
import type { AmbientState } from './ambient-weather';

/**
 * Pure rules of the ambient sky overlays (weather-d2-overlays-view, design note D2): which particle layers each ambient
 * state draws, and the lightning strike schedule. View only, no Phaser, no sim state. Rain, dust, sandstorm and wind
 * reuse the cast weather's layers by reference (same textures and presets); fog, storm rain, heat shimmer, ash fall and dust are the
 * additive `AMBIENT_LAYERS`. Lightning is an event inside a state: one strike per window at most, every strike goes
 * through `FlashGate`, and reduced motion gets no layers and no flash (decision 8).
 */

const [SUN, RAIN, SAND, GALE] = LAYERS as unknown as readonly [readonly WeatherLayer[], readonly WeatherLayer[], readonly WeatherLayer[], readonly WeatherLayer[]];
const pick = (from: readonly WeatherLayer[], ...ids: string[]): readonly WeatherLayer[] => from.filter((l) => ids.includes(l.id));

/** Layers per non-clear ambient state; `clear` has none. */
export const OVERLAY_LAYERS: Readonly<Record<AmbientState, readonly WeatherLayer[]>> = {
  clear: [],
  heatHaze: [AMBIENT_LAYERS.heatShimmer, ...pick(SUN, 'sunHaze')],
  ashFall: [AMBIENT_LAYERS.ashPall, AMBIENT_LAYERS.ashFlakes, ...pick(SUN, 'embers')],
  rain: RAIN,
  storm: [AMBIENT_LAYERS.stormRain, ...pick(RAIN, 'rainFog', 'splash')],
  fog: [AMBIENT_LAYERS.fogBank, AMBIENT_LAYERS.fogDrift],
  dust: [AMBIENT_LAYERS.dustVeil, AMBIENT_LAYERS.dustMotes],
  sandstorm: SAND,
  wind: GALE,
  // Dry lightning: wind-blown haze and dust only, no rain.
  lightning: pick(GALE, 'windHaze', 'windDust'),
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
  let h = (seed ^ Math.imul(n + 1, 0x9e3779b1)) | 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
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
 * The state whose overlay layers run for an ambient sample: the new state once its crossfade passes the midpoint, the old one
 * before; `clear` while a cast weather has the sky (`duck` under half) or the ambient is off. Drives `setAmbientOverlay`.
 */
export function overlayStateFor(s: { readonly state: AmbientState; readonly prev: AmbientState; readonly blend: number }, duck: number, on: boolean): AmbientState {
  if (!on || duck < 500) return 'clear';
  return s.blend >= 500 ? s.state : s.prev;
}

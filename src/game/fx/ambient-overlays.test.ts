import { describe, expect, it } from 'vitest';
import { ELEMENTS } from '@core/index';
import { AMBIENT_STATES, type AmbientState } from './ambient-weather';
import { FLASH_MIN_GAP_TICKS } from './flash-gate';
import {
  FLASH_PEAK, FLASH_TICKS, Lightning, OVERLAY_LAYERS, STRIKE_WINDOW_TICKS, flashAlpha, hasLightning, overlayLayers, overlayStateFor, strikeTick,
} from './ambient-overlays';
import { AMBIENT_LAYERS, LAYERS, WEATHER_TEXTURES } from './weather-particles';

describe('overlay layers', () => {
  it('every non-clear state of every stage has layers; clear has none', () => {
    expect(OVERLAY_LAYERS.clear).toEqual([]);
    const counts: Record<string, number> = {};
    for (const el of ELEMENTS) {
      for (const st of AMBIENT_STATES[el]) {
        const layers = overlayLayers(st, false);
        counts[`${el}/${st}`] = layers.length;
        for (const l of layers) expect(WEATHER_TEXTURES).toContain(l.tex);
      }
    }
    expect(counts).toEqual({ "fire/heatHaze": 2, "fire/ashFall": 3, "water/fog": 2, "water/rain": 3, "water/storm": 3, "earth/dust": 2, "earth/sandstorm": 3, "air/wind": 3, "air/lightning": 2 });
  });
  it('reuses the cast weather presets by reference where the look matches', () => {
    expect(OVERLAY_LAYERS.rain).toBe(LAYERS[1]);
    expect(OVERLAY_LAYERS.sandstorm).toBe(LAYERS[2]);
    expect(OVERLAY_LAYERS.wind).toBe(LAYERS[3]);
    expect(OVERLAY_LAYERS.fog).toContain(AMBIENT_LAYERS.fogBank);
  });
  it('every ambient state has its own look: no two states share a layer set, ash and dust are not the cast sun/sand', () => {
    const keys = (Object.keys(OVERLAY_LAYERS) as AmbientState[]).filter((st) => st !== 'clear').map((st) => OVERLAY_LAYERS[st].map((l) => l.id).sort().join('+'));
    expect(new Set(keys).size).toBe(keys.length);
    expect(OVERLAY_LAYERS.ashFall.map((l) => l.id)).not.toContain('ash');
    expect(OVERLAY_LAYERS.dust.map((l) => l.id)).not.toContain('dustCloud');
  });
  it('fog and dust veils are visible, not faint (start alpha at least 0.35)', () => {
    for (const l of [AMBIENT_LAYERS.fogBank, AMBIENT_LAYERS.dustVeil]) expect(l.alpha.start).toBeGreaterThanOrEqual(0.35);
  });
  it('reduced motion yields no particles for any state', () => {
    for (const st of Object.keys(OVERLAY_LAYERS) as AmbientState[]) expect(overlayLayers(st, true)).toEqual([]);
  });
  it('dry lightning has no rain', () => {
    expect(OVERLAY_LAYERS.lightning.some((l) => l.id.toLowerCase().includes('rain'))).toBe(false);
  });
});

describe('lightning', () => {
  it('only storm and dry lightning strike', () => {
    expect((Object.keys(OVERLAY_LAYERS) as AmbientState[]).filter(hasLightning).sort()).toEqual(['lightning', 'storm']);
  });
  it('strikes are deterministic, one per window at most, and far apart', () => {
    const ticks: number[] = [];
    for (let w = 0; w < 400; w++) {
      const s = strikeTick(9, w);
      expect(strikeTick(9, w)).toBe(s);
      if (s >= 0) {
        expect(Math.floor(s / STRIKE_WINDOW_TICKS)).toBe(w);
        ticks.push(s);
      }
    }
    expect(ticks.length).toBeGreaterThan(150);
    for (let i = 1; i < ticks.length; i++) expect((ticks[i] ?? 0) - (ticks[i - 1] ?? 0)).toBeGreaterThanOrEqual(FLASH_MIN_GAP_TICKS);
  });
  it('flashes are gated: none outside a storm, none when reduced, and the gate counts the rest', () => {
    const run = (state: AmbientState, reduced: boolean): { frames: number[]; lt: Lightning } => {
      const lt = new Lightning();
      const frames: number[] = [];
      for (let t = 0; t < 20000; t++) if (lt.alpha(9, state, t, reduced) > 0) frames.push(t);
      return { frames, lt };
    };
    const storm = run('storm', false);
    expect(storm.lt.shown).toBeGreaterThan(10);
    expect(storm.lt.refused).toBe(0);
    // Any 1 s window (50 ticks) holds at most 3 flashes.
    for (const f of storm.frames) expect(storm.frames.filter((g) => g >= f && g < f + 50).length).toBeLessThanOrEqual(FLASH_TICKS * 3);
    expect(run('rain', false).frames).toEqual([]);
    expect(run('storm', true).frames).toEqual([]);
    expect(run('lightning', true).lt.shown).toBe(0);
  });
  it('the flash fades from its peak to nothing', () => {
    expect(flashAlpha(0)).toBe(FLASH_PEAK);
    expect(flashAlpha(FLASH_TICKS)).toBe(0);
    expect(flashAlpha(-1)).toBe(0);
  });
  it('a flash lasts 6 ticks: the storm e2e polls every 6 ticks (ambient-overlays.spec.ts) and cannot step over one', () => {
    expect(FLASH_TICKS).toBe(6);
    expect(flashAlpha(FLASH_TICKS - 1)).toBeGreaterThan(0);
  });
});

describe('overlayStateFor', () => {
  const s = (blend: number) => ({ state: 'sandstorm' as const, prev: 'dust' as const, blend });
  it('switches from the old to the new state at the crossfade midpoint', () => {
    expect(overlayStateFor(s(499), 1000, true)).toBe('dust');
    expect(overlayStateFor(s(500), 1000, true)).toBe('sandstorm');
  });
  it('runs the coming state from the start of a fade in from a clear sky', () => {
    expect(overlayStateFor({ state: 'fog', prev: 'clear', blend: 0 }, 1000, true)).toBe('fog');
    expect(overlayStateFor({ state: 'clear', prev: 'fog', blend: 499 }, 1000, true)).toBe('fog');
    expect(overlayStateFor({ state: 'clear', prev: 'fog', blend: 500 }, 1000, true)).toBe('clear');
  });
  it('changes rain and wind with the badge and the sim, and with the call itself', () => {
    expect(overlayStateFor({ state: 'storm', prev: 'rain', blend: 0 }, 1000, true)).toBe('storm');
    expect(overlayStateFor({ state: 'clear', prev: 'wind', blend: 0 }, 1000, true)).toBe('clear');
    expect(overlayStateFor({ state: 'rain', prev: 'fog', blend: 0 }, 1000, true)).toBe('rain');
    const rain = { state: 'rain' as const, prev: 'rain' as const, blend: 1000 };
    expect(overlayStateFor(rain, 1000, true, true)).toBe('clear');
    expect(overlayStateFor(rain, 0, true, false)).toBe('rain');
  });
  it('is clear while a cast weather ducks the ambient or the ambient is off', () => {
    expect(overlayStateFor(s(1000), 499, true)).toBe('clear');
    expect(overlayStateFor(s(1000), 1000, false)).toBe('clear');
  });
});

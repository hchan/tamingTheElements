import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { WEATHER_TEXTURES, spawnBandX, type WeatherLayer } from './weather-particles';
import { applyWindow, createWeatherParticles, emitterConfig, ensureWeatherTextures, softenHaze, weatherTexKey } from './weather-particles-view';

type Emitter = Phaser.GameObjects.Particles.ParticleEmitter;

const asEmitter = (stub: object): Emitter => stub as unknown as Emitter;

describe('softenHaze', () => {
  it('enables filters then adds an internal blur at the given strength', () => {
    const addBlur = vi.fn();
    const e = { enableFilters: vi.fn(), filters: { internal: { addBlur } } };
    softenHaze(asEmitter(e), 1.5);
    expect(e.enableFilters).toHaveBeenCalledOnce();
    expect(addBlur).toHaveBeenCalledWith(0, 2, 2, 1.5);
  });

  it('does nothing at strength 0 or without filter support, and swallows a throw', () => {
    const e = { enableFilters: vi.fn() };
    softenHaze(asEmitter(e), 0);
    expect(e.enableFilters).not.toHaveBeenCalled();
    expect(() => { softenHaze(asEmitter({}), 1); }).not.toThrow();
    const dbg = vi.spyOn(console, 'debug').mockImplementation(() => undefined);
    const bad = { enableFilters: () => { throw new Error('x'); } };
    expect(() => { softenHaze(asEmitter(bad), 1); }).not.toThrow();
    expect(dbg).toHaveBeenCalled();
    dbg.mockRestore();
  });
});

describe('createWeatherParticles (the view hook weather-view and ambient-weather-view call)', () => {
  function fakeScene(): { scene: Phaser.Scene; made: Array<Record<string, ReturnType<typeof vi.fn>>> } {
    const made: Array<Record<string, ReturnType<typeof vi.fn>>> = [];
    const make = (): Record<string, ReturnType<typeof vi.fn>> => {
      const e: Record<string, ReturnType<typeof vi.fn>> = {};
      for (const k of ['setDepth', 'setAlpha', 'setPosition']) e[k] = vi.fn(() => e);
      for (const k of ['start', 'pause', 'resume', 'destroy']) e[k] = vi.fn();
      made.push(e);
      return e;
    };
    const scene = { textures: { exists: () => true }, add: { particles: make } } as unknown as Phaser.Scene;
    return { scene, made };
  }

  it('makes emitters per weather, is a no-op for an unchanged kind, and clears on 0', () => {
    const { scene, made } = fakeScene();
    const wp = createWeatherParticles(scene);
    expect(wp.count()).toBe(0);
    wp.set(1, false, 960);
    const n = wp.count();
    expect(n).toBeGreaterThan(0);
    wp.set(1, false, 960);
    expect(made.length).toBe(n);
    wp.set(0, false, 960);
    expect(wp.count()).toBe(0);
    for (const e of made) expect(e['destroy']).toHaveBeenCalled();
  });

  it('puts emitters at the camera scroll and follows it as the camera pans', () => {
    const { scene, made } = fakeScene();
    const wp = createWeatherParticles(scene);
    wp.set(1, false, 1920, { scrollX: 700, viewW: 640 });
    for (const e of made) expect(e['setPosition']).toHaveBeenLastCalledWith(700, 0);
    wp.setWindow({ scrollX: 900, viewW: 640 });
    for (const e of made) expect(e['setPosition']).toHaveBeenLastCalledWith(900, 0);
  });

  it('resizes the spawn band when the camera zoom changes the visible width', () => {
    const { scene, made } = fakeScene();
    const wp = createWeatherParticles(scene);
    wp.set(1, false, 1920, { scrollX: 700, viewW: 640 });
    wp.setWindow({ scrollX: 700, viewW: 1280 });
    const wide = made.map((e) => e['particleX'] as unknown as { min: number; max: number });
    for (const b of wide) expect(b.max - b.min).toBeGreaterThan(0);
    wp.setWindow({ scrollX: 700, viewW: 640 });
    made.forEach((e, i) => { expect((e['particleX'] as unknown as { max: number }).max).toBeLessThan((wide[i] as { max: number }).max); });
  });

  it('makes nothing with reduced motion, and fade and freeze reach every emitter', () => {
    const { scene, made } = fakeScene();
    const wp = createWeatherParticles(scene);
    wp.set(1, true, 960);
    expect(wp.count()).toBe(0);
    wp.set(1, false, 960);
    wp.setFade(0.5);
    wp.setFrozen(true);
    wp.setFrozen(false);
    for (const e of made) {
      expect(e['setAlpha']).toHaveBeenLastCalledWith(0.5);
      expect(e['pause']).toHaveBeenCalledOnce();
      expect(e['resume']).toHaveBeenCalledOnce();
    }
    wp.destroy();
    expect(wp.count()).toBe(0);
  });
});

describe('emitterConfig', () => {
  const layer: WeatherLayer = {
    id: 't', tex: 'speck', depth: 'front', x: { min: -0.1, max: 0.5 }, y: { min: 0.25, max: 1 }, lifespan: { min: 100, max: 200 },
    speedX: { min: -1, max: 2 }, speedY: { min: 3, max: 4 }, scale: { start: { min: 1, max: 3 }, end: { min: 0, max: 2 } },
    alpha: { start: 0.5, end: 0 }, tint: [0x112233, 0x445566], quantity: 2, frequency: 50, advance: 0,
  };

  it('scales x by the width and y by the arena height (720), starts not emitting and copies the tint', () => {
    const c = emitterConfig(layer, 1000);
    expect(c.x).toEqual({ min: -100, max: 500 });
    expect(c.y).toEqual({ min: 180, max: 720 });
    expect(c.emitting).toBe(false);
    expect(c.tint).toEqual([0x112233, 0x445566]);
    expect(c.tint).not.toBe(layer.tint);
    expect(c.scale).toEqual({ start: 2, end: 1 });
  });

  it('spans only the camera view when given its width (the emitter carries the scroll)', () => {
    expect(emitterConfig(layer, 1920, 640).x).toEqual({ min: -64, max: 320 });
  });
});

describe('applyWindow', () => {
  const layer: WeatherLayer = {
    id: 't', tex: 'speck', depth: 'front', x: { min: -0.1, max: 0.5 }, y: { min: 0.25, max: 1 }, lifespan: { min: 100, max: 200 },
    speedX: { min: -1, max: 2 }, speedY: { min: 3, max: 4 }, scale: { start: { min: 1, max: 3 }, end: { min: 0, max: 2 } },
    alpha: { start: 0.5, end: 0 }, tint: [0x112233], quantity: 2, frequency: 50, advance: 0,
  };

  it.each([640, 1280])('moves the emitter to the scroll and sets the band for a %i px view', (viewW) => {
    const stub = { setPosition: vi.fn(), particleX: undefined as unknown };
    applyWindow(asEmitter(stub), layer, 1920, { scrollX: 700, viewW });
    expect(stub.setPosition).toHaveBeenCalledWith(700, 0);
    const band = spawnBandX(layer, 1920, { scrollX: 0, viewW });
    expect(stub.particleX).toEqual({ min: band.min, max: band.max });
  });
});

describe('ensureWeatherTextures', () => {
  it('creates each texture once; a second call with them present creates nothing', () => {
    const have = new Set<string>();
    const createCanvas = vi.fn((key: string) => {
      have.add(key);
      return { getContext: () => ({ createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData: vi.fn() }), refresh: vi.fn() };
    });
    const scene = { textures: { exists: (k: string) => have.has(k), createCanvas } } as unknown as Phaser.Scene;
    ensureWeatherTextures(scene);
    expect(createCanvas).toHaveBeenCalledTimes(WEATHER_TEXTURES.length);
    expect(have.has(weatherTexKey(WEATHER_TEXTURES[0] as never))).toBe(true);
    ensureWeatherTextures(scene);
    expect(createCanvas).toHaveBeenCalledTimes(WEATHER_TEXTURES.length);
  });
});

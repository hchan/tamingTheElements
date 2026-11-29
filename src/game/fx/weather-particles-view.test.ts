import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { createWeatherParticles, softenHaze } from './weather-particles-view';

type Emitter = Phaser.GameObjects.Particles.ParticleEmitter;

describe('softenHaze', () => {
  it('enables filters then adds an internal blur at the given strength', () => {
    const addBlur = vi.fn();
    const e = { enableFilters: vi.fn(), filters: { internal: { addBlur } } };
    softenHaze(e as unknown as Emitter, 1.5);
    expect(e.enableFilters).toHaveBeenCalledOnce();
    expect(addBlur).toHaveBeenCalledWith(0, 2, 2, 1.5);
  });

  it('does nothing at strength 0 or without filter support, and swallows a throw', () => {
    const e = { enableFilters: vi.fn() };
    softenHaze(e as unknown as Emitter, 0);
    expect(e.enableFilters).not.toHaveBeenCalled();
    expect(() => { softenHaze({} as Emitter, 1); }).not.toThrow();
    const dbg = vi.spyOn(console, 'debug').mockImplementation(() => undefined);
    const bad = { enableFilters: () => { throw new Error('x'); } };
    expect(() => { softenHaze(bad as unknown as Emitter, 1); }).not.toThrow();
    expect(dbg).toHaveBeenCalled();
    dbg.mockRestore();
  });
});

describe('createWeatherParticles (the view hook weather-view and ambient-weather-view call)', () => {
  function fakeScene(): { scene: Phaser.Scene; made: Array<Record<string, ReturnType<typeof vi.fn>>> } {
    const made: Array<Record<string, ReturnType<typeof vi.fn>>> = [];
    const make = (): Record<string, ReturnType<typeof vi.fn>> => {
      const e: Record<string, ReturnType<typeof vi.fn>> = {};
      for (const k of ['setDepth', 'setAlpha']) e[k] = vi.fn(() => e);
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

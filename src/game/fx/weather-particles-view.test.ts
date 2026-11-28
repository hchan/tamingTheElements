import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { softenHaze } from './weather-particles-view';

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

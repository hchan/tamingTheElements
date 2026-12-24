import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { createWeatherParticles } from './weather-particles-view';

// Moved from tests/e2e/weather-particles.spec.ts (e2e-trophy-move-weather-overlap-1223): each element weather runs exactly three
// emitter layers, Eclipse and reduced motion run none, and a change of kind swaps the set.
const ELEMENT_KINDS = [1, 2, 3, 4] as const;
const ECLIPSE = 5;

function fakeScene(): Phaser.Scene {
  const make = (): Record<string, ReturnType<typeof vi.fn>> => {
    const e: Record<string, ReturnType<typeof vi.fn>> = {};
    for (const k of ['setDepth', 'setAlpha', 'setPosition']) e[k] = vi.fn(() => e);
    for (const k of ['start', 'pause', 'resume', 'destroy']) e[k] = vi.fn();
    return e;
  };
  return { textures: { exists: () => true }, add: { particles: make } } as unknown as Phaser.Scene;
}

describe('weather emitters per kind (weather-particles.spec)', () => {
  it('each element weather (sun, rain, sandstorm, gale) runs three emitters', () => {
    for (const kind of ELEMENT_KINDS) {
      const wp = createWeatherParticles(fakeScene());
      wp.set(kind, false, 960);
      expect(wp.count(), `kind ${String(kind)}`).toBe(3);
    }
  });
  it('Eclipse runs none and replaces an element weather cleanly', () => {
    const wp = createWeatherParticles(fakeScene());
    wp.set(3, false, 960);
    expect(wp.count()).toBe(3);
    wp.set(ECLIPSE, false, 960);
    expect(wp.count()).toBe(0);
  });
  it('reduced motion runs no emitter for any kind', () => {
    for (const kind of [...ELEMENT_KINDS, ECLIPSE]) {
      const wp = createWeatherParticles(fakeScene());
      wp.set(kind, true, 960);
      expect(wp.count(), `kind ${String(kind)}`).toBe(0);
    }
  });
});

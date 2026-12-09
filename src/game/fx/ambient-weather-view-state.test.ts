import type Phaser from 'phaser';
import type { RenderView } from '@core/index';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./weather-particles-view', () => ({
  createWeatherParticles: () => ({ set: () => undefined, setFade: () => undefined, setFrozen: () => undefined, count: () => 7, destroy: () => undefined }),
}));

import { ambientState, mountAmbientWeatherView } from './ambient-weather-view';

type Handler = () => void;

/** A scene with chainable graphics stubs and a tiny event bus (postupdate, shutdown, destroy). */
function fakeScene(): { scene: Phaser.Scene; emit: (name: string) => void } {
  const handlers = new Map<string, Set<Handler>>();
  const set = (n: string): Set<Handler> => {
    let s = handlers.get(n);
    if (!s) handlers.set(n, (s = new Set()));
    return s;
  };
  const gfx = (): unknown => new Proxy({}, { get: () => () => gfx() });
  const events = {
    on: (n: string, f: Handler) => { set(n).add(f); return events; },
    once: (n: string, f: Handler) => { set(n).add(f); return events; },
    off: (n: string, f: Handler) => { set(n).delete(f); return events; },
  };
  const scene = { add: { graphics: gfx }, events } as unknown as Phaser.Scene;
  return { scene, emit: (n) => { for (const f of [...set(n)]) f(); } };
}

const view = (): RenderView => ({ tick: 5, arcade: () => undefined }) as unknown as RenderView;

describe('ambientState (per-scene WeakMap reader)', () => {
  it('is undefined for a scene that never mounted', () => {
    expect(ambientState(fakeScene().scene)).toBeUndefined();
  });

  it('returns the clear idle frame after a mount, with the emitter count', () => {
    const f = fakeScene();
    mountAmbientWeatherView(f.scene, view(), 1, () => false);
    expect(ambientState(f.scene)).toEqual({
      state: 'clear', prev: 'clear', blend: 1000, duck: 1000, weight: 0, tint: 0, emitters: 7, light: undefined, lightAlpha: 0,
    });
    f.emit('postupdate');
    expect(ambientState(f.scene)?.state).toBe('clear');
  });

  it('is isolated per scene', () => {
    const a = fakeScene();
    const b = fakeScene();
    mountAmbientWeatherView(a.scene, view(), 1, () => false);
    expect(ambientState(a.scene)).toBeDefined();
    expect(ambientState(b.scene)).toBeUndefined();
    mountAmbientWeatherView(b.scene, view(), 2, () => false);
    a.emit('shutdown');
    expect(ambientState(a.scene)).toBeUndefined();
    expect(ambientState(b.scene)).toBeDefined();
  });

  it('is cleared on shutdown and on destroy', () => {
    for (const ev of ['shutdown', 'destroy']) {
      const f = fakeScene();
      mountAmbientWeatherView(f.scene, view(), 1, () => false);
      f.emit(ev);
      expect(ambientState(f.scene)).toBeUndefined();
    }
  });
});

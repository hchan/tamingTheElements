import type Phaser from 'phaser';
import { LUMINANCE_SIM_ON, type RenderView } from '@core/index';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./weather-particles-view', () => ({
  createWeatherParticles: () => ({ set: () => undefined, setFade: () => undefined, setFrozen: () => undefined, count: () => 7, destroy: () => undefined }),
}));

import { ambientState, mountAmbientWeatherView, STATE_INTENSITY } from './ambient-weather-view';
import { BLEND_FULL, ambientAt } from './ambient-weather';
import { PHASE_TINTS, darkness, lightPhaseAt, lightTint, phaseTint } from './light-cycle';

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
    expect(ambientState(a.scene)?.state).toBe('clear');
    expect(ambientState(b.scene)).toBeUndefined();
    mountAmbientWeatherView(b.scene, view(), 2, () => false);
    a.emit('shutdown');
    expect(ambientState(a.scene)).toBeUndefined();
    expect(ambientState(b.scene)).toMatchObject({ state: 'clear', emitters: 7, blend: 1000 });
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

describe('mounted view: sim value wins, own schedule is the fallback', () => {
  const arcadeView = (tick: number): RenderView => ({ tick, arcade: () => ({ stage: 2, weather: 0, gameTick: tick }) }) as unknown as RenderView;
  /** A tick where water's own schedule is plainly not `storm` and not mid-crossfade. */
  const ownTick = 20;

  it('uses the sim block when the source returns one (storm is not the schedule at this tick)', () => {
    const own = ambientAt('water', 1, ownTick);
    expect(own.state).not.toBe('storm');
    const f = fakeScene();
    mountAmbientWeatherView(f.scene, arcadeView(ownTick), 1, () => false, () => ({ kind: 4, prev: 3, blend: 400 }));
    f.emit('postupdate');
    expect(ambientState(f.scene)).toMatchObject({ state: 'storm', prev: 'rain', blend: 400 });
  });

  it('reads the RenderView accessor the way arena-lazy-views wires it (accessor value wins; undefined falls back)', () => {
    let aw: { stage: number; kind: number; prev: number; blend: number } | undefined = { stage: 2, kind: 4, prev: 3, blend: 400 };
    const v = { tick: ownTick, arcade: () => ({ stage: 2, weather: 0, gameTick: ownTick }), ambientWeather: () => aw } as unknown as RenderView;
    const f = fakeScene();
    mountAmbientWeatherView(f.scene, v, 1, () => false, () => v.ambientWeather());
    f.emit('postupdate');
    expect(ambientState(f.scene)).toMatchObject({ state: 'storm', prev: 'rain', blend: 400 });
    aw = undefined;
    f.emit('postupdate');
    expect(ambientState(f.scene)?.state).toBe(ambientAt('water', 1, ownTick).state);
  });

  it('falls back to the view schedule when the source is absent or returns undefined (flag off)', () => {
    const own = ambientAt('water', 1, ownTick);
    for (const sim of [undefined, () => undefined]) {
      const f = fakeScene();
      mountAmbientWeatherView(f.scene, arcadeView(ownTick), 1, () => false, sim);
      f.emit('postupdate');
      expect(ambientState(f.scene)).toMatchObject({ state: own.state, prev: own.prev, blend: own.blend });
    }
  });

  it('reduced motion still snaps weight to the state: the same sim sample gives the state weight, not the crossfade mix', () => {
    const sim = (): { kind: number; prev: number; blend: number } => ({ kind: 4, prev: 0, blend: 500 });
    const run = (reduced: boolean): number => {
      const f = fakeScene();
      mountAmbientWeatherView(f.scene, arcadeView(ownTick), 1, () => reduced, sim);
      f.emit('postupdate');
      return ambientState(f.scene)?.weight ?? -1;
    };
    expect(run(true)).toBeGreaterThan(run(false));
    expect(run(true)).toBe(STATE_INTENSITY.storm / BLEND_FULL);
  });
});

describe('mounted view: the day phase drives the sky tint when the sim uses it', () => {
  /** View tick 20 (the old schedule's opening day) against a game tick well into the match. */
  const at = (gameTick: number): RenderView => ({ tick: 20, arcade: () => ({ stage: 2, weather: 0, gameTick }) }) as unknown as RenderView;
  const run = (gameTick: number, seed: number, dayPhase?: boolean): ReturnType<typeof ambientState> => {
    const f = fakeScene();
    mountAmbientWeatherView(f.scene, at(gameTick), seed, () => true, undefined, dayPhase);
    f.emit('postupdate');
    return ambientState(f.scene);
  };

  it('on: reads the seed and the game tick, with no DAY / NIGHT sample', () => {
    const alphas = new Set<number>();
    for (const seed of [0, 1, 7, 99]) {
      for (const gameTick of [0, 749, 750, 1500]) {
        const s = run(gameTick, seed, true);
        expect(s?.light).toBeUndefined();
        expect(s?.lightAlpha, `seed ${String(seed)} tick ${String(gameTick)}`).toBe(phaseTint(seed, gameTick, true).alpha);
        alphas.add(s?.lightAlpha ?? -1);
      }
    }
    expect(alphas.size).toBeGreaterThan(3);
    expect(Object.keys(PHASE_TINTS)).toHaveLength(8);
  });

  it('is the default', () => {
    expect(LUMINANCE_SIM_ON).toBe(true);
    for (const seed of [0, 7]) expect(run(1700, seed)).toEqual(run(1700, seed, true));
  });

  it('off: the old day / night sample on the view tick', () => {
    for (const seed of [0, 7]) {
      const s = run(1700, seed, false);
      expect(s?.light).toEqual(lightPhaseAt(seed, 20));
      expect(s?.lightAlpha).toBe(lightTint(darkness(lightPhaseAt(seed, 20), true)).alpha);
    }
  });
});

import type Phaser from 'phaser';
import type { RenderView } from '@core/index';
import { describe, expect, it, vi } from 'vitest';

// Both ambient views are mounted on one fake scene (the e2e specs ambient-weather, ambient-overlays and ambient-overlays-stages
// drove the same wiring through a browser). Only the weather particle factory is replaced; the overlay emitters are fakes.
const wpCalls: { kind: number; reduced: boolean }[] = [];
vi.mock('./weather-particles-view', async (orig) => ({
  ...(await orig<typeof import('./weather-particles-view')>()),
  createWeatherParticles: () => ({
    set: (kind: number, reduced: boolean) => { wpCalls.push({ kind, reduced }); },
    setFade: () => undefined,
    setFrozen: () => undefined,
    count: () => 0,
    destroy: () => undefined,
  }),
}));

import { mountAmbientWeatherView, ambientState, STAGE_KIND } from './ambient-weather-view';
import { ambientOverlayState, mountAmbientOverlays, setAmbientOverlay } from './ambient-overlays-view';
import { strikeTick } from './ambient-overlays';
import { SKY_TINTS } from './weather-fx';
import type { AmbientState } from './ambient-weather';

type Fn = () => void;
function fakeScene(): { scene: Phaser.Scene; emit: (n: string) => void; washes: { visible: boolean }[] } {
  const map = new Map<string, Set<Fn>>();
  const bag = (n: string): Set<Fn> => { let s = map.get(n); if (!s) map.set(n, (s = new Set())); return s; };
  const events = {
    on: (n: string, f: Fn) => { bag(n).add(f); return events; },
    once: (n: string, f: Fn) => { bag(n).add(f); return events; },
    off: (n: string, f: Fn) => { bag(n).delete(f); return events; },
  };
  const washes: { visible: boolean }[] = [];
  const gfx = (): unknown => new Proxy({}, { get: () => () => gfx() });
  const scene = {
    events,
    game: { loop: { delta: 16 } },
    cameras: { main: { worldView: { x: 0, width: 1920 } } },
    textures: { exists: () => true },
    add: {
      graphics: gfx,
      particles: () => {
        const e: Record<string, unknown> = {
          setDepth: () => e, setPosition: () => e, start: () => e, pause: () => e, resume: () => e,
          destroy: () => undefined,
          getAliveParticleCount: () => 0,
        };
        return e;
      },
      rectangle: () => {
        const r: Record<string, unknown> & { visible: boolean } = { visible: true, setOrigin: () => r, setDepth: () => r, setAlpha: () => r, setVisible: (v: boolean) => { r.visible = v; return r; }, destroy: () => undefined };
        washes.push(r);
        return r;
      },
    },
  };
  return { scene: scene as unknown as Phaser.Scene, emit: (n) => { for (const f of [...bag(n)]) f(); }, washes };
}

interface Sim { kind: number; prev: number; blend: number }
interface Rig { emit: (n: string) => void; scene: Phaser.Scene; v: { tick: number; stage: number; weather: number }; washes: { visible: boolean }[] }
function rig(stage: number, sim: Sim, reduced = false, seed = 1, tick = 91): Rig {
  const f = fakeScene();
  const v = { tick, stage, weather: 0 };
  const rv = { get tick() { return v.tick; }, arcade: () => ({ stage: v.stage, weather: v.weather }) } as unknown as RenderView;
  mountAmbientOverlays(f.scene, rv, seed, () => reduced);
  mountAmbientWeatherView(f.scene, rv, seed, () => reduced, () => sim);
  wpCalls.length = 0;
  return { emit: f.emit, scene: f.scene, v, washes: f.washes };
}
const lastKind = (): number | undefined => wpCalls[wpCalls.length - 1]?.kind;

// stage (RenderArcade.stage 1 fire .. 4 air), state, sim kind int, state intensity per mille, layers the overlay runs. Literals, not table reads.
const STAGES: ReadonlyArray<readonly [string, number, AmbientState, number, number, number]> = [
  ['Fire', 1, 'heatHaze', 1, 500, 2], ['Water', 2, 'storm', 4, 1000, 3], ['Earth', 3, 'dust', 6, 500, 2], ['Air', 4, 'lightning', 9, 900, 2],
];

describe('ambient weather wiring (was ambient-weather.spec.ts stage tests)', () => {
  it.each(STAGES)('%s stage mid-crossfade: partial tint, the overlay layers run once past the midpoint', (_n, stage, state, kind, intensity, layers) => {
    const r = rig(stage, { kind, prev: 0, blend: 600 });
    r.emit('postupdate');
    const a = ambientState(r.scene);
    const weight = (600 * intensity) / 1e6;
    expect(a).toMatchObject({ state, prev: 'clear', blend: 600, duck: 1000 });
    expect(a?.weight).toBeCloseTo(weight, 9);
    expect(a?.weight).toBeGreaterThan(0);
    expect(a?.weight).toBeLessThan(1);
    const alpha = SKY_TINTS[stage - 1]?.[1] ?? 0;
    expect(a?.tint).toBeCloseTo(weight * 0.6 * alpha, 9);
    expect(a?.tint).toBeGreaterThan(0);
    expect(ambientOverlayState(r.scene)).toMatchObject({ state, emitters: layers });
    expect(lastKind()).toBe(0); // the overlay owns the particles: no doubled stage-kind layer
  });

  it.each(STAGES)('%s stage before the midpoint: the stage-kind particles run and the overlay is still clear', (_n, stage, _s, kind) => {
    const r = rig(stage, { kind, prev: 0, blend: 400 });
    r.emit('postupdate');
    expect(ambientOverlayState(r.scene)).toMatchObject({ state: 'clear', emitters: 0 });
    expect(lastKind()).toBe(stage); // fire 1, water 2, earth 3, air 4
    expect(STAGE_KIND[(['fire', 'water', 'earth', 'air'] as const)[stage - 1] ?? 'void']).toBe(stage);
  });

  it('a cast weather ducks the ambient to nothing and it fades back after', () => {
    const r = rig(2, { kind: 4, prev: 4, blend: 1000 });
    r.emit('postupdate');
    expect(ambientState(r.scene)).toMatchObject({ state: 'storm', duck: 1000 });
    expect(ambientOverlayState(r.scene)).toMatchObject({ state: 'storm', emitters: 3 });
    r.v.weather = 2;
    for (let i = 0; i < 20; i++) { r.v.tick += 10; r.emit('postupdate'); }
    expect(ambientState(r.scene)).toMatchObject({ duck: 0, weight: 0, tint: 0 });
    expect(lastKind()).toBe(0);
    expect(ambientOverlayState(r.scene)).toMatchObject({ state: 'clear', emitters: 0 });
    r.v.weather = 0;
    for (let i = 0; i < 20; i++) { r.v.tick += 10; r.emit('postupdate'); }
    expect(ambientState(r.scene)).toMatchObject({ duck: 1000 });
    expect(ambientOverlayState(r.scene)?.state).toBe('storm');
  });

  it('reduced motion: the state is a still tint, no overlay emitters, no crossfade mix', () => {
    const r = rig(2, { kind: 4, prev: 0, blend: 500 }, true);
    r.emit('postupdate');
    const a = ambientState(r.scene);
    expect(a?.weight).toBeCloseTo(1, 9); // storm intensity 1000, not the 0.5 crossfade mix
    expect(a?.tint).toBeGreaterThan(0);
    expect(ambientOverlayState(r.scene)).toMatchObject({ emitters: 0 });
    expect(wpCalls.length).toBeGreaterThan(0);
    expect(wpCalls.every((c) => c.reduced)).toBe(true);
  });
});

describe('ambient overlay layers on every stage (was ambient-overlays.spec.ts and ambient-overlays-stages.spec.ts)', () => {
  const EXPECTED: ReadonlyArray<readonly [AmbientState, number]> = [
    ['heatHaze', 2], ['ashFall', 3], ['rain', 3], ['storm', 3], ['fog', 2], ['dust', 2], ['sandstorm', 3], ['wind', 3], ['lightning', 2],
  ];
  it('every state runs its own emitters when forced, and clear removes them', () => {
    const r = rig(2, { kind: 0, prev: 0, blend: 1000 });
    expect(ambientOverlayState(r.scene)).toMatchObject({ state: 'clear', emitters: 0 });
    for (const [state, n] of EXPECTED) {
      expect(setAmbientOverlay(r.scene, state)).toBe(true);
      expect(ambientOverlayState(r.scene)).toMatchObject({ state, emitters: n });
    }
    setAmbientOverlay(r.scene, 'clear');
    expect(ambientOverlayState(r.scene)?.emitters).toBe(0);
  });
});

describe('storm lightning through the gate in the view (was ambient-overlays.spec.ts storm and reduced tests)', () => {
  it('polling every 6 ticks from the intro tick finds a flash within 134 strides with seed 7, once, none refused', () => {
    const r = rig(2, { kind: 4, prev: 4, blend: 1000 }, false, 7, 91);
    setAmbientOverlay(r.scene, 'storm');
    let seen = ambientOverlayState(r.scene);
    for (let i = 0; i < 134 && !((seen?.flash ?? 0) > 0); i++) {
      r.v.tick += 6;
      r.emit('postupdate');
      seen = ambientOverlayState(r.scene);
    }
    expect(seen?.flash).toBeGreaterThan(0);
    expect(seen?.flashes).toBeGreaterThanOrEqual(1);
    expect(seen?.refused).toBe(0);
  });
  it('reduced motion: a strike tick draws no flash and no wash', () => {
    let seed = 1;
    while (strikeTick(seed, 0) < 0) seed++;
    const r = rig(2, { kind: 4, prev: 4, blend: 1000 }, true, seed, strikeTick(seed, 0));
    setAmbientOverlay(r.scene, 'storm');
    r.emit('postupdate');
    r.v.tick += 400;
    r.emit('postupdate');
    expect(ambientOverlayState(r.scene)).toMatchObject({ state: 'storm', emitters: 0, flashes: 0, flash: 0 });
    expect(r.washes).toHaveLength(0);
  });
});

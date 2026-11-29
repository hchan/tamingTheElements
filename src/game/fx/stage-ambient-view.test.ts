import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import type { Element } from '@core/index';
import { AMBIENT_LAYERS, type AmbientLayer, AMBIENT_TEXTURES, STAGE_AMBIENT_DEPTH, ambientLayers } from './stage-ambient';
import { ambientEmitterConfig, createStageAmbient } from './stage-ambient-view';

interface FakeEmitter {
  tex: string;
  cfg: Record<string, unknown>;
  depth: number | undefined;
  started: number | undefined;
  destroyed: boolean;
  alive: number;
}

/** A scene whose `add.particles` records each emitter and whose texture manager records created canvases. */
function fakeScene() {
  const emitters: FakeEmitter[] = [];
  const textures = new Set<string>();
  const scene = {
    textures: {
      exists: (k: string) => textures.has(k),
      createCanvas: (k: string) => {
        textures.add(k);
        const grad = { addColorStop: () => undefined };
        const ctx = { translate: () => undefined, scale: () => undefined, createRadialGradient: () => grad, fillRect: () => undefined };
        return { getContext: () => ctx, refresh: () => undefined };
      },
    },
    add: {
      particles: (_x: number, _y: number, tex: string, cfg: Record<string, unknown>) => {
        const e: FakeEmitter = { tex, cfg, depth: undefined, started: undefined, destroyed: false, alive: 3 };
        emitters.push(e);
        const proxy = {
          setDepth: (d: number) => { e.depth = d; return proxy; },
          start: (adv: number) => { e.started = adv; },
          destroy: () => { e.destroyed = true; },
          getAliveParticleCount: () => (e.destroyed ? 0 : e.alive),
        };
        return proxy;
      },
    },
  } as unknown as Phaser.Scene;
  return { scene, emitters, textures };
}

const ELEMENTS = Object.keys(AMBIENT_LAYERS) as Element[];

describe('ambientEmitterConfig', () => {
  const [embers, heat] = AMBIENT_LAYERS.fire as [AmbientLayer, AmbientLayer];
  it('scales spawn bands by the playfield width and arena height and averages the scale spans', () => {
    const c = ambientEmitterConfig(embers, 1000);
    expect(c.x).toEqual({ min: embers.x.min * 1000, max: embers.x.max * 1000 });
    expect(c.y).toEqual({ min: embers.y.min * 720, max: embers.y.max * 720 });
    expect(c.scale).toEqual({ start: (0.22 + 0.4) / 2, end: (0.04 + 0.1) / 2 });
    expect(c.alpha).toEqual({ values: [0, embers.alpha, 0] });
    expect(c.tint).toEqual([...embers.tint]);
    expect(c.emitting).toBe(false);
  });
  it('adds ADD blend only for additive layers and gravityY only when set', () => {
    expect(ambientEmitterConfig(embers, 1000).blendMode).toBe('ADD');
    expect(ambientEmitterConfig(heat, 1000).blendMode).toBeUndefined();
    expect('gravityY' in ambientEmitterConfig(heat, 1000)).toBe(heat.gravityY !== undefined);
    const withGravity = { ...heat, gravityY: 12 };
    expect(ambientEmitterConfig(withGravity, 1000).gravityY).toBe(12);
  });
});

describe('createStageAmbient', () => {
  for (const el of ELEMENTS) {
    it(`${el}: one emitter per layer, behind fighters, started with the layer's advance`, () => {
      const f = fakeScene();
      const a = createStageAmbient(f.scene, el, 1280);
      expect(a.state()).toEqual({ emitters: 0, particles: 0 });
      a.update(false);
      const layers = ambientLayers(el, false);
      expect(a.state().emitters).toBe(layers.length);
      expect(f.emitters.map((e) => e.tex)).toEqual(layers.map((l) => `stage-ambient:${l.tex}`));
      expect(f.emitters.map((e) => e.started)).toEqual(layers.map((l) => l.advance));
      expect(f.emitters.every((e) => e.depth === STAGE_AMBIENT_DEPTH)).toBe(true);
      expect(a.state().particles).toBe(3 * layers.length);
    });
  }

  it('makes each texture once and a second update adds no emitters', () => {
    const f = fakeScene();
    const a = createStageAmbient(f.scene, 'fire', 1280);
    a.update(false);
    a.update(false);
    expect(f.emitters).toHaveLength(AMBIENT_LAYERS.fire.length);
    expect([...f.textures].sort()).toEqual(AMBIENT_TEXTURES.map((t) => `stage-ambient:${t}`).sort());
    a.update(true);
    a.update(false);
    expect(f.textures.size).toBe(AMBIENT_TEXTURES.length);
  });

  it('reduced motion removes the emitters and switching it off brings them back', () => {
    const f = fakeScene();
    const a = createStageAmbient(f.scene, 'water', 1280);
    a.update(true);
    expect(a.state().emitters).toBe(0);
    expect(f.emitters).toHaveLength(0);
    a.update(false);
    expect(a.state().emitters).toBe(AMBIENT_LAYERS.water.length);
    a.update(true);
    expect(a.state()).toEqual({ emitters: 0, particles: 0 });
    expect(f.emitters.every((e) => e.destroyed)).toBe(true);
    a.update(false);
    expect(a.state().emitters).toBe(AMBIENT_LAYERS.water.length);
  });

  it('destroy empties the state and destroys every emitter', () => {
    const f = fakeScene();
    const a = createStageAmbient(f.scene, 'air', 1280);
    a.update(false);
    a.destroy();
    expect(a.state()).toEqual({ emitters: 0, particles: 0 });
    expect(f.emitters.every((e) => e.destroyed)).toBe(true);
    a.destroy();
    expect(a.state().emitters).toBe(0);
  });
});

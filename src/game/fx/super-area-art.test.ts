import type Phaser from 'phaser';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  ARCADE_TEAM_BASE, ArcadeT, Cmd, DEFAULT_SIM_FLAGS, METER_MAX, ROUND_INTRO_TICKS, SIM_VERSION, characterId, createMatch, createRenderView, step,
} from '@core/index';
import { forgetSuperAreaPaint } from './super-area-art';
import { mountSuperAreaView } from './super-area-view';
import { Emitter } from './terrain-view-testkit';

/**
 * Painting a super area's texture takes several frames' worth of time, so the fight makes what its heroes can cast ahead of
 * need: a slice a frame from the round intro on, and never again in a rematch. These run the real sim and view.
 */

/** A scene with every floor and debris strip loaded that records each canvas made and each tile sprite's texture. */
function fakeScene() {
  const textures = new Set(['bg:fire', 'bg:water', 'bg:earth', 'bg:air', 'sprite:cinderSprayLoop', 'sprite:hurlRockLoop']);
  const canvases: string[] = [];
  const sprites: string[] = [];
  const chain = (): unknown => {
    const o: unknown = new Proxy({ texture: { key: '' } }, { get: (t, name) => (name === 'texture' ? t.texture : () => o) });
    return o;
  };
  const pixels = (w: number, h: number): { data: Uint8ClampedArray } => ({ data: new Uint8ClampedArray(w * h * 4).fill(128) });
  const scene = {
    events: new Emitter(),
    textures: {
      exists: (key: string) => textures.has(key),
      get: () => ({ getSourceImage: () => ({ width: 128, height: 16 }) }),
      remove: (key: string) => { textures.delete(key); },
      createCanvas: (key: string) => {
        textures.add(key);
        canvases.push(key);
        const ctx = { drawImage: () => undefined, getImageData: (_x: number, _y: number, w: number, h: number) => pixels(w, h), createImageData: pixels, putImageData: () => undefined };
        return { getContext: () => ctx, refresh: () => undefined };
      },
    },
    add: {
      tileSprite: (_x: number, _y: number, _w: number, _h: number, key: string) => { sprites.push(key); return chain(); },
      graphics: () => chain(),
    },
  } as unknown as Phaser.Scene;
  const painted = (): string[] => canvases.filter((k) => k !== 'superarea:read').sort();
  return { scene, canvases, sprites, painted };
}

function match(p1: readonly string[], p2: readonly string[]) {
  const side = (heroes: readonly string[]) => heroes.map((h) => ({ character: characterId(h), xp: 1 }));
  const world = createMatch({
    simVersion: SIM_VERSION, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1, p1: side(p1), p2: side(p2),
  });
  return { world, view: createRenderView(world) };
}

/** Mounts the area view and plays the round intro at 60 frames a second, noting the most canvases any one frame made. */
function intro(m: ReturnType<typeof match>, s = fakeScene()) {
  const v = mountSuperAreaView(s.scene, m.view, () => ({ reduceMotion: false, highContrast: false }));
  let most = 0;
  let last = 0;
  let frames = 0;
  for (let t = 0; t < ROUND_INTRO_TICKS; t++) {
    v.consume(step(m.world, [0, 0]));
    for (; frames < Math.floor(((t + 1) * 6) / 5); frames++) {
      const before = s.canvases.length;
      v.frame();
      most = Math.max(most, s.canvases.length - before);
      if (s.canvases.length > before) last = frames + 1;
    }
  }
  return { ...s, v, most, last };
}

const DIRS = [0, 2, 4, 6];
const turned = (kind: string, element: string): string[] => DIRS.map((d) => `superarea:${kind}:${element}:${String(d)}:0`);
const vortex = (element: string): string[] => [0, 1, 2, 3, 4, 5].map((f) => `superarea:vortex:${element}:0:${String(f)}`);

beforeEach(() => { forgetSuperAreaPaint(); });

describe('super area textures are made ahead of need', () => {
  for (const [hero, dirs] of [['fiara', DIRS], ['curomo', DIRS], ['cyclonius', [0, 4]], ['pax', [0, 4]]] as const) {
    it(`after the intro, casting ${hero}'s super builds nothing`, () => {
      for (const dir of dirs) {
        const m = match([hero], ['echo']);
        const s = intro(m);
        const built = s.canvases.length;
        const state = m.world.state;
        state.arcade[ARCADE_TEAM_BASE + ArcadeT.meter] = METER_MAX;
        state.dir[0] = dir;
        for (let i = 0; i < 60; i++) {
          s.v.consume(step(m.world, [i === 0 ? Cmd.super : 0, 0]));
          s.v.frame();
        }
        expect(s.sprites.some((k) => k.startsWith('superarea:')), `${hero} dir ${String(dir)} painted`).toBe(true);
        expect(s.canvases.length, `${hero} dir ${String(dir)}`).toBe(built);
      }
    });
  }

  it('makes only what the heroes of the match can cast, benched partners too, one texture a frame at most', () => {
    const s = intro(match(['fiara', 'curomo'], ['pax']));
    expect(s.painted()).toEqual([...turned('beam', 'fire'), ...turned('wisp', 'fire'), ...turned('tide', 'water'), 'superarea:quake:earth:0:0'].sort());
    expect(s.most).toBe(1);
  });

  it('has every shape ready within the intro', () => {
    const s = intro(match(['fiara', 'curomo'], ['pax', 'cyclonius']));
    expect(s.painted()).toEqual(
      [...turned('beam', 'fire'), ...turned('wisp', 'fire'), ...turned('tide', 'water'), 'superarea:quake:earth:0:0', ...vortex('air')].sort(),
    );
  });

  it('a rematch only uploads the painted pixels again, and a restart of the scene makes nothing', () => {
    intro(match(['fiara'], ['echo']));
    const s = intro(match(['fiara'], ['echo']));
    expect(s.canvases).not.toContain('superarea:read');
    expect(s.painted()).toEqual([...turned('beam', 'fire'), ...turned('wisp', 'fire'), ...vortex('air')].sort());
    // Nothing left to paint: one frame for each texture.
    expect(s.last).toBe(s.canvases.length);
    const made = s.canvases.length;
    intro(match(['fiara'], ['echo']), s);
    expect(s.canvases.length).toBe(made);
  });
});

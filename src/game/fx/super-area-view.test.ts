import type Phaser from 'phaser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SuperShape, arcadePlayfield, type RenderView } from '@core/index';
import type { SuperArea } from './super-area';
import { CUTIN_DEPTH } from './cutin-gate';
import { TIDE_FOLLOW_TICKS } from './super-area';
import { forgetSuperAreaPaint } from './super-area-art';
import { mountSuperAreaView, type SuperAreaPrefs } from './super-area-view';
import { Emitter } from './terrain-view-testkit';

/** The painted look of the super areas: clipped to the playfield, pooled, still under reduced motion, plain without art. */

const live: SuperArea[] = [];
vi.mock('./super-area', () => ({ TIDE_FOLLOW_TICKS: 24, createSuperAreas: () => ({ consume: () => undefined, areas: () => live }) }));

interface Sprite {
  texture: { key: string };
  box: number[];
  tile: number[];
  scale: number[];
  alpha: number[];
  depth: number;
  visible: boolean;
  destroyed: boolean;
}

function fakeSprite(key: string): Sprite {
  const s: Sprite = { texture: { key }, box: [0, 0, 0, 0], tile: [0, 0], scale: [1, 1], alpha: [1, 1, 1, 1], depth: 0, visible: true, destroyed: false };
  const set: Record<string, (...a: number[]) => void> = {
    setPosition: (x = 0, y = 0) => { s.box[0] = x; s.box[1] = y; },
    setSize: (w = 0, h = 0) => { s.box[2] = w; s.box[3] = h; },
    setTileScale: (x = 1, y = 1) => { s.scale = [x, y]; },
    setTilePosition: (x = 0, y = 0) => { s.tile = [x, y]; },
    setAlpha: (...a) => { s.alpha = a; },
    setDepth: (d = 0) => { s.depth = d; },
  };
  const proxy: Sprite = new Proxy(s, {
    get(target, name: string) {
      if (name in target) return target[name as keyof Sprite];
      return (...a: unknown[]) => {
        if (name === 'setTexture') target.texture = { key: a[0] as string };
        else if (name === 'setVisible') target.visible = a[0] as boolean;
        else if (name === 'destroy') target.destroyed = true;
        else set[name]?.(...(a as number[]));
        return proxy;
      };
    },
  });
  return proxy;
}

type Call = readonly [string, ...number[]];

function fakeScene(loaded: readonly string[]) {
  const textures = new Set(loaded);
  const sprites: Sprite[] = [];
  const calls: Call[] = [];
  const baked: string[] = [];
  let graphics = 0;
  let destroyed = 0;
  const depths: number[] = [];
  const g: unknown = new Proxy({}, {
    get(_t, name: string) {
      return (...a: number[]) => {
        if (name === 'setDepth') depths.push(a[0] ?? 0);
        if (name === 'clear') calls.length = 0;
        else if (name === 'destroy') destroyed++;
        else calls.push([name, ...a]);
        return g;
      };
    },
  });
  const pixels = (w: number, h: number): { data: Uint8ClampedArray } => ({ data: Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => (i * 37) % 251) });
  const scene = {
    events: new Emitter(),
    textures: {
      exists: (key: string) => textures.has(key),
      get: () => ({ getSourceImage: () => ({ width: 128, height: 16 }) }),
      remove: (key: string) => { textures.delete(key); },
      createCanvas: (key: string) => {
        textures.add(key);
        baked.push(key);
        const ctx = { drawImage: () => undefined, getImageData: (_x: number, _y: number, w: number, h: number) => pixels(w, h), createImageData: pixels, putImageData: () => undefined };
        return { getContext: () => ctx, refresh: () => undefined };
      },
    },
    add: {
      tileSprite: (_x: number, _y: number, _w: number, _h: number, key: string) => { const s = fakeSprite(key); sprites.push(s); return s; },
      graphics: () => { graphics++; return g; },
    },
  } as unknown as Phaser.Scene;
  return { scene, textures, sprites, calls, depths, baked, shown: () => sprites.filter((s) => s.visible && !s.destroyed), made: () => graphics, destroyed: () => destroyed };
}

const ART = ['bg:fire', 'bg:water', 'bg:earth', 'bg:air', 'sprite:cinderSprayLoop', 'sprite:hurlRockLoop'];
const pf = arcadePlayfield();
const area = (a: Partial<SuperArea>): SuperArea => ({ shape: SuperShape.quake, element: 'earth', dir: 0, age: 0, x: 100, y: 142, w: 560, h: 560, ...a });
const beamAt = (dir: number): SuperArea =>
  area({ shape: SuperShape.beam, element: 'fire', dir, ...(dir === 0 || dir === 4 ? { x: 300, y: 320, w: 900, h: 160 } : { x: 700, y: pf.y, w: 160, h: 300 }) });

function mount(loaded: readonly string[] = ART, prefs: SuperAreaPrefs = { reduceMotion: false, highContrast: false }) {
  const s = fakeScene(loaded);
  const v = mountSuperAreaView(s.scene, { forEachCharacter: () => undefined } as unknown as RenderView, () => prefs);
  const show = (...areas: SuperArea[]): void => { live.splice(0, live.length, ...areas); v.frame(); };
  return { ...s, v, show };
}

beforeEach(() => {
  live.length = 0;
  forgetSuperAreaPaint();
});

describe('clipped to the playfield', () => {
  it('cuts a quake that reaches over the crowd wall, and leaves the cut sides without a rim', () => {
    const s = mount(ART, { reduceMotion: false, highContrast: true });
    s.show(area({}));
    const [quake] = s.shown();
    expect(quake?.box).toEqual([100, pf.y, 560, pf.h]);
    // The paint stays pinned to the box, so the cut takes its top off instead of squashing it.
    expect((quake?.tile[1] ?? 0) * (quake?.scale[1] ?? 0)).toBeCloseTo(pf.y - 142);
    expect(s.calls.filter(([n]) => n === 'strokePath')).toHaveLength(2);
    expect(s.calls.filter(([n]) => n === 'strokeRect')).toEqual([['strokeRect', 100, pf.y, 560, pf.h]]);
  });

  it('rims all four sides of a box that is inside, within 10 px of its edge', () => {
    const s = mount();
    const box = { x: 300, y: 250, w: 300, h: 300 };
    s.show(area(box));
    expect(s.calls.filter(([n]) => n === 'strokePath')).toHaveLength(4);
    for (const [name, x = 0, y = 0] of s.calls) {
      if (name !== 'moveTo' && name !== 'lineTo') continue;
      expect(x).toBeGreaterThanOrEqual(box.x - 10);
      expect(x).toBeLessThanOrEqual(box.x + box.w + 10);
      expect(y).toBeGreaterThanOrEqual(box.y - 10);
      expect(y).toBeLessThanOrEqual(box.y + box.h + 10);
    }
  });

  it('draws nothing for a box wholly outside', () => {
    const s = mount();
    s.show(area({ y: 0, h: 100 }));
    expect(s.shown()).toEqual([]);
    expect(s.calls).toEqual([]);
  });
});

describe('beams and tides', () => {
  it('cover the box in all four directions, fading in from the caster', () => {
    const s = mount();
    for (const dir of [0, 2, 4, 6]) {
      const a = beamAt(dir);
      s.show(a);
      const [head, body, wisp] = s.shown();
      expect(body?.box).toEqual(wisp?.box);
      const across = dir === 0 || dir === 4;
      const along = across ? 0 : 1;
      expect((head?.box[along + 2] ?? 0) + (body?.box[along + 2] ?? 0)).toBe(across ? a.w : a.h);
      const atStart = dir === 0 || dir === 6;
      expect((head?.box[along] ?? 0) < (body?.box[along] ?? 0), `dir ${String(dir)}`).toBe(atStart);
      // Corners TL, TR, BL, BR: exactly the two at the caster's end are faint.
      const faint = (head?.alpha ?? []).map((v, i) => (v < 1 ? i : -1)).filter((i) => i >= 0);
      expect(faint).toEqual({ 0: [0, 2], 2: [2, 3], 4: [1, 3], 6: [0, 1] }[dir]);
      expect(body?.texture.key).toBe(`superarea:beam:fire:${String(dir)}:0`);
    }
  });

  it('paint a tide wall across the way it travels', () => {
    const s = mount();
    s.show(area({ shape: SuperShape.tide, element: 'water', dir: 4, x: 700, y: pf.y, w: 120, h: pf.h }));
    expect(s.shown().map((p) => [p.texture.key, p.box])).toEqual([['superarea:tide:water:4:0', [700, pf.y, 120, pf.h]]]);
  });

  it('run while live and hold still under reduced motion', () => {
    for (const reduceMotion of [false, true]) {
      const s = mount(ART, { reduceMotion, highContrast: false });
      const tiles = (age: number): string => {
        s.show({ ...beamAt(0), age }, area({ shape: SuperShape.vortex, element: 'air', age }));
        return JSON.stringify(s.shown().map((p) => [p.texture.key, p.tile]));
      };
      expect(tiles(1) === tiles(9)).toBe(reduceMotion);
    }
  });
});

describe('a tidal wave against the cut-in', () => {
  const tide = (a: Partial<SuperArea>): SuperArea => area({ shape: SuperShape.tide, element: 'water', dir: 0, x: 500, y: pf.y, w: 120, h: pf.h, ...a });
  const wall = (s: ReturnType<typeof mount>, a: SuperArea): { depth: number; alpha: number; crest: number } => {
    s.show(a);
    const [body] = s.shown();
    return { depth: body?.depth ?? 0, alpha: body?.alpha[0] ?? 0, crest: s.depths[s.depths.length - 1] ?? 0 };
  };

  it('is drawn over the cut-in until it hits, and under the fight from then on', () => {
    const s = mount();
    const coming = wall(s, tide({ sinceCast: 17, struck: false }));
    expect(coming.depth).toBeGreaterThan(CUTIN_DEPTH);
    expect(coming.crest).toBeGreaterThan(CUTIN_DEPTH);
    // Damage numbers are up: the wall goes under them, only the thinned crest stays over the cut-in.
    const hit = wall(s, tide({ sinceCast: 22, struck: true, after: 0 }));
    expect(hit.depth).toBeLessThan(0);
    expect(hit.crest).toBeGreaterThan(CUTIN_DEPTH);
    const later = wall(s, tide({ sinceCast: 45, struck: true, after: 8 }));
    expect(later.depth).toBeLessThan(0);
    expect(later.crest).toBeLessThan(0);
    expect(later.alpha).toBeGreaterThan(0.8);
    expect(wall(s, tide({ sinceCast: 60, struck: true, after: TIDE_FOLLOW_TICKS })).alpha).toBeLessThan(0.2);
    // A wave that is still out once the cut-in has gone is an ordinary area again.
    expect(wall(s, tide({ sinceCast: 30, struck: false })).depth).toBeLessThan(0);
  });

  it('leaves the next super in its slot under the fighters and opaque', () => {
    const s = mount();
    s.show(tide({ sinceCast: 17 }));
    s.show(tide({ sinceCast: 60, after: TIDE_FOLLOW_TICKS }));
    s.show(area({}));
    const [body] = s.shown();
    expect(body?.depth).toBeLessThan(0);
    expect(body?.alpha).toEqual([1]);
  });

  it('outlines in white only while the wave can still hurt', () => {
    const s = mount(ART, { reduceMotion: true, highContrast: true });
    s.show(tide({ sinceCast: 17 }));
    expect(s.calls.filter(([n]) => n === 'strokeRect')).toHaveLength(1);
    s.show(tide({ sinceCast: 45, after: 4 }));
    expect(s.calls.filter(([n]) => n === 'strokeRect')).toEqual([]);
    expect(s.calls.some(([n]) => n === 'fillPath')).toBe(true);
  });
});

describe('pooled', () => {
  it('reuses its sprites and textures from frame to frame and super to super', () => {
    const s = mount();
    for (let age = 0; age < 5; age++) s.show({ ...beamAt(0), age });
    const made = [s.sprites.length, s.baked.length];
    for (let age = 5; age < 30; age++) s.show({ ...beamAt(0), age });
    s.show();
    expect(s.shown()).toEqual([]);
    s.show(beamAt(0));
    expect([s.sprites.length, s.baked.length]).toEqual(made);
    expect(s.sprites).toHaveLength(3);
    expect(s.made()).toBe(1);
    // A quake in the same slot takes the beam's body and hides the other two.
    s.show(area({}));
    expect(s.sprites).toHaveLength(3);
    expect(s.shown()).toHaveLength(1);
  });

  it('keeps only the painted textures, not the canvas it read the art with', () => {
    const s = mount();
    s.show(beamAt(0));
    expect(s.textures.has('superarea:read')).toBe(false);
    expect(s.textures.has('superarea:beam:fire:0:0')).toBe(true);
  });
});

describe('without its art', () => {
  it('falls back to the plain fill, still inside the playfield', () => {
    const s = mount([]);
    s.show(area({}), beamAt(0));
    expect(s.sprites).toEqual([]);
    const rects = s.calls.filter(([n]) => n === 'fillRect');
    expect(rects.length).toBeGreaterThan(1);
    for (const [, , y = 0, , h = 0] of rects) {
      expect(y).toBeGreaterThanOrEqual(pf.y);
      expect(y + h).toBeLessThanOrEqual(pf.y + pf.h);
    }
  });

  it('still paints when only the debris strip is missing', () => {
    const s = mount(['bg:earth']);
    s.show(area({}));
    expect(s.shown()).toHaveLength(1);
  });
});

it('destroys every sprite and the rim on teardown', () => {
  const s = mount();
  s.show(beamAt(0), area({}));
  s.v.destroy();
  expect(s.sprites).toHaveLength(4);
  expect(s.sprites.every((p) => p.destroyed)).toBe(true);
  expect(s.destroyed()).toBe(1);
});

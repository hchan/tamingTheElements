import type Phaser from 'phaser';
import { describe, expect, it, vi } from 'vitest';
import { FLOOR_LIGHT_DEPTH, MAX_FLOOR_LIGHTS, STAGE_LIGHT, mountFloorLight } from './floor-light';

interface Img { depth: number; lighting: boolean; alpha: number; visible: boolean; destroyed: boolean }
interface Log { lights: { x: number; y: number; intensity: number }[]; enabled: boolean; ambient: number; img: Img[]; normalMapNoise: boolean[] }

function fakeScene(type = 2, withLights = true): { scene: Phaser.Scene; log: Log; restore: () => void; listeners: Set<() => void> } {
  const log: Log = { lights: [], enabled: false, ambient: -1, img: [], normalMapNoise: [] };
  class Src { constructor(public t: unknown, public gl: unknown) {} }
  const lights = {
    enable: () => { log.enabled = true; },
    disable: () => { log.enabled = false; },
    setAmbientColor: (c: number) => { log.ambient = c; },
    addLight: (x: number, y: number) => { const l = { x, y, intensity: 1 }; log.lights.push(l); return l; },
    removeLight: (l: { x: number; y: number; intensity: number }) => { log.lights.splice(log.lights.indexOf(l), 1); },
  };
  const noiseObj = { setOrigin: () => noiseObj, destroy: () => undefined };
  const add = {
    noisesimplex2d: (c: { noiseNormalMap?: boolean }) => { log.normalMapNoise.push(c.noiseNormalMap === true); return noiseObj; },
    image: () => {
      const r: Img = { depth: 0, lighting: false, alpha: 1, visible: false, destroyed: false };
      log.img.push(r);
      const self: Record<string, unknown> = {};
      self.setOrigin = () => self;
      self.setDisplaySize = () => self;
      self.setBlendMode = () => self;
      self.setDepth = (d: number) => ((r.depth = d), self);
      self.setLighting = (b: boolean) => ((r.lighting = b), self);
      self.setVisible = (v: boolean) => ((r.visible = v), self);
      self.setAlpha = (a: number) => ((r.alpha = a), self);
      self.destroy = () => { r.destroyed = true; };
      return self;
    },
  };
  const dyn = { fill: () => undefined, draw: () => undefined, render: () => undefined, getWebGLTexture: () => ({}) };
  const store = new Map<string, unknown>();
  const textures = {
    addDynamicTexture: (k: string) => { store.set(k, { dataSource: [], source: [new Src(null, null)] }); return dyn; },
    get: (k: string) => store.get(k),
    remove: (k: string) => { store.delete(k); },
  };
  const listeners = new Set<() => void>();
  const renderer = {
    type,
    on: (e: string, f: () => void) => { if (e === 'restorewebgl') listeners.add(f); },
    off: (e: string, f: () => void) => { if (e === 'restorewebgl') listeners.delete(f); },
  };
  const scene = { sys: { game: { renderer } }, add, textures, ...(withLights ? { lights } : {}) };
  return { scene: scene as unknown as Phaser.Scene, log, restore: () => { listeners.forEach((f) => { f(); }); }, listeners };
}

const boxes = [100, 200, 40, 80, 500, 220, 40, 80];

describe('floor-light', () => {
  it('lights a normal-mapped sheet from each fighter, dim and over the tiles', () => {
    STAGE_LIGHT.forEach((s, i) => {
      const { scene, log } = fakeScene();
      const f = mountFloorLight(scene, 1280, 720);
      f.update(i + 1, 0.5, boxes, 2);
      expect(log.normalMapNoise).toEqual([true]);
      expect(log.enabled).toBe(true);
      expect(log.ambient).toBe(s.ambient);
      expect(log.img[0]?.lighting).toBe(true);
      expect(log.img[0]?.depth).toBe(FLOOR_LIGHT_DEPTH);
      expect(log.img[0]?.alpha).toBeCloseTo(s.alpha * 0.5);
      expect(s.alpha).toBeLessThanOrEqual(0.4); // dim: fighters stay the brightest thing
      expect(log.lights.map((l) => [l.x, l.y])).toEqual([[120, 280], [520, 300]]);
      expect(f.probe()).toEqual({ made: true, visible: true, alpha: s.alpha * 0.5, lights: 2 });
    });
  });

  it('caps the lights, follows the fighters and drops them with the sheet', () => {
    const { scene, log } = fakeScene();
    const f = mountFloorLight(scene, 1280, 720);
    f.update(1, 1, new Array<number>(16 * 4).fill(10), 16);
    expect(log.lights).toHaveLength(MAX_FLOOR_LIGHTS);
    f.update(1, 1, boxes, 1);
    expect(log.lights).toHaveLength(1);
    f.update(0, 1, boxes, 1);
    expect(f.probe().visible).toBe(false);
    f.destroy();
    expect(log.lights).toHaveLength(0);
    expect(log.enabled).toBe(false);
    expect(log.img[0]?.destroyed).toBe(true);
  });

  it('swaps the sheet when the stage changes', () => {
    const { scene, log } = fakeScene();
    const f = mountFloorLight(scene, 1280, 720);
    f.update(1, 1, boxes, 1);
    f.update(2, 1, boxes, 1);
    expect(log.img[0]?.destroyed).toBe(true);
    expect(log.img).toHaveLength(2);
  });

  it('draws the sheet again after a restored WebGL context, and stops listening when destroyed', () => {
    const { scene, log, restore, listeners } = fakeScene();
    const f = mountFloorLight(scene, 1280, 720);
    f.update(1, 1, boxes, 1);
    restore(); // the drawn textures are empty now
    f.update(1, 1, boxes, 1);
    expect(log.img[0]?.destroyed).toBe(true);
    expect(log.img).toHaveLength(2);
    expect(log.normalMapNoise).toEqual([true, true]);
    f.update(1, 1, boxes, 1);
    expect(log.img).toHaveLength(2);
    f.destroy();
    expect(listeners.size).toBe(0);
  });

  it('is skipped without WebGL or lights and never throws', () => {
    for (const [type, withLights] of [[1, true], [2, false]] as const) {
      const { scene, log } = fakeScene(type, withLights);
      const f = mountFloorLight(scene, 1280, 720);
      f.update(1, 1, boxes, 2);
      expect(f.probe()).toEqual({ made: false, visible: false, alpha: 0, lights: 0 });
      expect(log.img).toHaveLength(0);
      f.destroy();
    }
  });

  it('logs once at debug level when building throws, then stays off without retrying', () => {
    const debug = vi.spyOn(console, 'debug').mockImplementation(() => undefined);
    try {
      const { scene, log } = fakeScene();
      let calls = 0;
      (scene.add as unknown as Record<string, unknown>)['noisesimplex2d'] = () => { calls++; throw new Error('no shader'); };
      const f = mountFloorLight(scene, 1280, 720);
      f.update(1, 1, boxes, 2);
      f.update(1, 1, boxes, 2);
      expect(debug).toHaveBeenCalledTimes(1);
      expect(debug.mock.calls[0]?.[0]).toBe('floor light unavailable');
      expect(calls).toBe(1);
      expect(f.probe().made).toBe(false);
      expect(log.img).toHaveLength(0);
      f.destroy();
    } finally {
      debug.mockRestore();
    }
  });
});

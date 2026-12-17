import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { POP_RECTS_KEY } from '../hud/arcade-hud';
import { CUT_BAND_KEY } from '../hud/cut-numbers';
import { POP_MS, POP_POOL, SUPER_NUMBER_POOL } from './hit-feel';
import { createNumberPool } from './shock-numbers';

interface Rec {
  text: string;
  x: number;
  y: number;
  alpha: number;
  visible: boolean;
  scale: number;
  fontSize: number;
  displayWidth: number;
  displayHeight: number;
  originX: number;
  originY: number;
}

/** A scene stub: Proxy text objects that record what was set on them, a Map-backed registry, a 1280x720 canvas (resolution 1). */
function fakeScene(withRegistry = true): { scene: Phaser.Scene; reg: Map<string, unknown>; texts: Rec[] } {
  const reg = new Map<string, unknown>();
  const texts: Rec[] = [];
  const text = (): unknown => {
    const t: Rec = { text: '', x: 0, y: 0, alpha: 1, visible: true, scale: 1, fontSize: 0, displayWidth: 60, displayHeight: 40, originX: 0.5, originY: 0.5 };
    texts.push(t);
    const chain: unknown = new Proxy(t, {
      get: (o, k: string) =>
        k in o
          ? (o as unknown as Record<string, unknown>)[k]
          : (...a: unknown[]) => {
              if (k === 'setText') o.text = String(a[0]);
              if (k === 'setPosition') [o.x, o.y] = [a[0] as number, a[1] as number];
              if (k === 'setAlpha') o.alpha = a[0] as number;
              if (k === 'setVisible') o.visible = a[0] as boolean;
              if (k === 'setScale') o.scale = a[0] as number;
              if (k === 'setFontSize') o.fontSize = a[0] as number;
              return chain;
            },
    });
    return chain;
  };
  const scene = {
    add: { text },
    scale: { width: 1280, height: 720 },
    cameras: { main: { zoom: 1, scrollX: 0, scrollY: 0, width: 1280, height: 720 } },
    ...(withRegistry
      ? { registry: { get: (k: string) => reg.get(k), set: (k: string, v: unknown) => reg.set(k, v), remove: (k: string) => reg.delete(k) } }
      : {}),
  } as unknown as Phaser.Scene;
  return { scene, reg, texts };
}

describe('number pool: pops', () => {
  it('starts a pop, merges a close second hit (amount adds, size +4) and starts a far one separately', () => {
    const { scene, texts } = fakeScene();
    const pool = createNumberPool(scene);
    expect(pool.pop(100, 200, 10, 38)).toBe('started');
    expect(texts[0]).toMatchObject({ text: '10', fontSize: 38, visible: true });
    expect(pool.pop(110, 205, 5, 30)).toBe('merged');
    expect(pool.pops).toHaveLength(1);
    expect(texts[0]).toMatchObject({ text: '15', fontSize: 42 });
    expect(pool.pop(900, 200, 7, 38)).toBe('started');
    expect(pool.pops).toHaveLength(2);
  });

  it('recycles the oldest slot once the pool is full', () => {
    const { scene } = fakeScene();
    const pool = createNumberPool(scene);
    for (let i = 0; i < POP_POOL + 1; i++) expect(pool.pop(i * 300, 0, i + 1, 38)).toBe('started');
    expect(pool.pops).toHaveLength(POP_POOL);
    expect(pool.pops[0]?.amount).toBe(POP_POOL + 1);
  });

  it('step floats and fades a pop, then hides it once POP_MS has passed (returns liveness)', () => {
    const { scene, texts } = fakeScene();
    const pool = createNumberPool(scene);
    pool.pop(100, 200, 10, 38);
    expect(pool.step(120)).toBe(true);
    expect(texts[0]?.y).toBeCloseTo(200 - 14 - 26 * (120 / POP_MS), 6);
    expect(texts[0]?.alpha).toBe(1);
    expect(pool.step(POP_MS)).toBe(false);
    expect(texts[0]?.visible).toBe(false);
    expect(pool.pops[0]?.live).toBe(false);
  });

  it('fades a pop overlapping the super cut-in band to 0.12 and leaves one outside at full alpha', () => {
    const { scene, reg, texts } = fakeScene();
    const pool = createNumberPool(scene);
    reg.set(CUT_BAND_KEY, { top: 300, bottom: 400 });
    pool.pop(100, 415, 10, 38); // box 395..435 just overlaps the band 300..400
    pool.pop(900, 250, 10, 38); // box 230..270 does not
    pool.step(10);
    expect(texts[0]?.alpha).toBeCloseTo(0.12, 6);
    expect(texts[1]?.alpha).toBe(1);
  });

  it('holdFade applies the same fade to live pops without ageing them', () => {
    const { scene, reg, texts } = fakeScene();
    const pool = createNumberPool(scene);
    pool.pop(100, 360, 10, 38);
    reg.set(CUT_BAND_KEY, { top: 300, bottom: 400 });
    pool.holdFade();
    expect(texts[0]?.alpha).toBeCloseTo(0.12, 6);
    expect(pool.pops[0]?.age).toBe(0);
    reg.delete(CUT_BAND_KEY);
    pool.holdFade();
    expect(texts[0]?.alpha).toBe(1);
  });

  it('seek sets the age of every live number and pop', () => {
    const { scene } = fakeScene();
    const pool = createNumberPool(scene);
    pool.pop(100, 200, 10, 38);
    pool.superHit(500, 300, 20, 0.2, false);
    pool.seek(250);
    expect(pool.pops[0]?.age).toBe(250);
    expect(pool.nums[0]?.age).toBe(250);
  });
});

describe('number pool: gold super numbers and rects', () => {
  it('starts, merges (sum) and recycles gold numbers', () => {
    const { scene, texts } = fakeScene();
    const pool = createNumberPool(scene);
    expect(pool.superHit(400, 300, 36, 0.1, false)).toBe('started');
    expect(pool.superHit(404, 296, 300, 0.9, false)).toBe('merged');
    expect(pool.nums).toHaveLength(1);
    expect(texts[0]?.text).toBe('336');
    for (let i = 0; i < SUPER_NUMBER_POOL; i++) pool.superHit(100 + i * 400, 100, 5, 0.1, false);
    expect(pool.nums).toHaveLength(SUPER_NUMBER_POOL);
  });

  it('step reports liveness for a gold number and ends it after its life', () => {
    const { scene } = fakeScene();
    const pool = createNumberPool(scene);
    pool.superHit(400, 300, 36, 0.1, false);
    expect(pool.step(16)).toBe(true);
    expect(pool.step(5000)).toBe(false);
    expect(pool.nums[0]?.live).toBe(false);
  });

  it('publishes world rects (pops first, then gold) into the registry, and a merged gold hit republishes at once', () => {
    const { scene, reg } = fakeScene();
    const pool = createNumberPool(scene);
    pool.pop(100, 200, 10, 38);
    pool.superHit(400, 300, 36, 0.1, false);
    pool.step(1);
    const rects = reg.get(POP_RECTS_KEY) as { x: number; y: number; w: number; h: number }[];
    expect(rects).toHaveLength(2);
    expect(rects[1]).toMatchObject({ w: 60, h: 40 });
    rects.length = 0; // a merge must refill the same array immediately
    pool.superHit(401, 301, 1, 0.1, false);
    expect(reg.get(POP_RECTS_KEY)).toBe(rects);
    expect(rects).toHaveLength(2);
  });

  it('publish without a registry does nothing', () => {
    const { scene } = fakeScene(false);
    const pool = createNumberPool(scene);
    pool.pop(100, 200, 10, 38);
    pool.publish();
    expect(pool.pops).toHaveLength(1);
    expect(pool.pops[0]?.amount).toBe(10);
  });

  it('drop forgets everything and empties the rects; release removes the registry key', () => {
    const { scene, reg } = fakeScene();
    const pool = createNumberPool(scene);
    pool.pop(100, 200, 10, 38);
    pool.step(1);
    const rects = reg.get(POP_RECTS_KEY) as unknown[];
    expect(rects).toHaveLength(1);
    pool.drop();
    expect(pool.pops).toHaveLength(0);
    expect(pool.nums).toHaveLength(0);
    expect(rects).toHaveLength(0);
    pool.release();
    expect(reg.has(POP_RECTS_KEY)).toBe(false);
  });
});

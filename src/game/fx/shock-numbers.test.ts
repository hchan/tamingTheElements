import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { CHIP_RECTS_KEY, NUMBER_TOP, POP_RECTS_KEY } from '../hud/arcade-hud';
import { CUT_BAND_KEY } from '../hud/cut-numbers';
import { ORB_RECTS_KEY } from '../hud/orb-clear';
import { POP_MS, POP_POOL, SUPER_NUMBER_MERGE_MS, SUPER_NUMBER_POOL } from './hit-feel';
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
  /** The unscaled box, from the label and font size (Georgia Bold digits, 8 px outline). */
  readonly width: number;
  readonly height: number;
}

/** A scene stub: Proxy text objects that record what was set on them, a Map-backed registry, a 1280x720 canvas (resolution 1). */
function fakeScene(withRegistry = true): { scene: Phaser.Scene; reg: Map<string, unknown>; texts: Rec[] } {
  const reg = new Map<string, unknown>();
  const texts: Rec[] = [];
  const text = (): unknown => {
    const t: Rec = {
      text: '', x: 0, y: 0, alpha: 1, visible: true, scale: 1, fontSize: 0, displayWidth: 60, displayHeight: 40, originX: 0.5, originY: 0.5,
      get width() { return this.text.length * this.fontSize * 0.626 + 8; },
      get height() { return this.fontSize * 1.14 + 8; },
    };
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

describe('number pool: gold numbers keep a digit apart', () => {
  /** Sideways and vertical space between two centred gold numbers, negative when they overlap on that axis. */
  const space = (a: Rec, b: Rec): { x: number; y: number } => ({ x: Math.abs(a.x - b.x) - (a.width + b.width) / 2, y: Math.abs(a.y - b.y) - (a.height + b.height) / 2 });
  const digits = (a: Rec, b: Rec): number => (0.626 * (a.fontSize + b.fontSize)) / 2;

  // Measured in seeded fights (damage-number-merge-1227): gold "149" (89 px) and "22" (51 px) 150 px apart, 26 to 39 px of space.
  it('moves a second gold number sideways to at least a digit from the first', () => {
    const { scene, texts } = fakeScene();
    const pool = createNumberPool(scene);
    pool.superHit(500, 400, 149, 0.28, false);
    pool.step(200);
    expect(pool.superHit(650, 400, 22, 0.04, false)).toBe('started');
    pool.step(1);
    const [a, b] = texts;
    expect(a && b).toBeTruthy();
    if (a && b) expect(space(a, b).x).toBeGreaterThanOrEqual(digits(a, b));
    expect(pool.nums[1]?.x).toBe(650); // the spot stays, so a later hit still merges by it
  });

  // Measured: "175" printed over "157" on the same x once the first was past its 600 ms merge window.
  it('puts a gold number on an old one a line apart, inside the view and below the HUD band', () => {
    const { scene, texts } = fakeScene();
    const pool = createNumberPool(scene);
    pool.superHit(600, 400, 157, 0.27, false);
    pool.step(SUPER_NUMBER_MERGE_MS + 40);
    expect(pool.superHit(600, 400, 175, 0.3, false)).toBe('started');
    pool.step(1);
    const [a, b] = texts;
    expect(a && b).toBeTruthy();
    if (!a || !b) return;
    const s = space(a, b);
    expect(Math.max(s.x - digits(a, b), s.y)).toBeGreaterThanOrEqual(0);
    expect(b.y - b.height / 2).toBeGreaterThanOrEqual(NUMBER_TOP);
    expect(b.x - b.width / 2).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width / 2).toBeLessThanOrEqual(1280);
  });

  it('leaves a gold number that is well clear where it was asked for', () => {
    const { scene } = fakeScene();
    const pool = createNumberPool(scene);
    pool.superHit(200, 400, 40, 0.1, false);
    pool.superHit(900, 400, 40, 0.1, false);
    expect([pool.nums[1]?.dx, pool.nums[1]?.dy]).toEqual([0, 0]);
  });
});

describe('number pool: magic orbs', () => {
  // The fake camera maps world px to HUD px 1:1; the fake text is 60 x 40, centred.
  const rows = [{ x: 120, y: 124, w: 124, h: 20 }, { x: 1036, y: 124, w: 124, h: 20 }];
  const play = (orbs: boolean): { ys: number[]; published: unknown } => {
    const { scene, reg, texts } = fakeScene();
    if (orbs) reg.set(ORB_RECTS_KEY, rows);
    const pool = createNumberPool(scene);
    pool.pop(180, 134, 8, 38);
    pool.superHit(1100, 130, 250, 0.3, true);
    pool.pop(600, 134, 9, 38);
    pool.step(0);
    return { ys: texts.map((t) => t.y), published: reg.get(POP_RECTS_KEY) };
  };

  it('with no orbs drawn (the switch off) every number stays at its spot', () => {
    expect(play(false).ys).toEqual([134, 130, 134]);
  });

  it('draws a pop or gold number under the orbs, and publishes it where it is drawn', () => {
    const { ys, published } = play(true);
    // Under the row (124 + 20 + 6 gap), by the half height of the centred text.
    expect(ys).toEqual([170, 170, 134]);
    expect(published).toContainEqual({ x: 150, y: 150, w: 60, h: 40 });
  });
});

describe('number pool: a reused slot', () => {
  it('forgets that its last number was sent below the orbs', () => {
    const { scene, reg, texts } = fakeScene();
    reg.set(ORB_RECTS_KEY, [{ x: 120, y: 124, w: 124, h: 20 }]);
    const pool = createNumberPool(scene);
    pool.pop(180, 134, 8, 38);
    pool.step(0);
    expect(pool.pops[0]?.under).toBe(true);
    pool.step(5000); // it ends
    for (let i = 0; i < 40; i++) {
      pool.pop(180, 300, 8, 38);
      pool.step(0);
      pool.step(5000);
    }
    expect(pool.pops.map((p) => p.under)).toEqual(pool.pops.map(() => false));
    expect(texts.length).toBeGreaterThan(0);
  });
});

describe('number pool: the top of the screen', () => {
  it('draws the numbers of a fighter near the top under the HUD band and the join-in prompt, not behind them', () => {
    const { scene, reg, texts } = fakeScene();
    // Chip slots: two status rows, the sky badge, the join-in prompt.
    reg.set(CHIP_RECTS_KEY, [[], [], [], [{ x: 580, y: 101, w: 120, h: 47 }]]);
    const pool = createNumberPool(scene);
    pool.pop(180, 60, 8, 38);
    pool.superHit(1100, 90, 250, 0.3, true);
    pool.pop(640, 100, 32, 60);
    pool.step(0);
    // The box is 40 px, centred: its top stops 6 px under the band (102) or under the prompt (148).
    expect(texts.map((t) => t.y)).toEqual([128, 128, 174]);
  });
});

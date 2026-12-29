import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { ArcadeHudModel, HUD_AVOID_KEY, HUD_AVOID_LUMINANCE, NUMBER_MS, type HudRect } from '../hud/arcade-hud';
import type { HudFlags } from '../hud/hud-ctx';
import { HudNumbers } from '../hud/hud-numbers';
import { POP_MS, SUPER_NUMBER_MS } from './hit-feel';
import { createNumberPool } from './shock-numbers';

/** The time-of-day chip's published box in a 1280x720 fight (HUD px; the camera below is at zoom 1, so world px are HUD px). */
const CHIP: HudRect = { x: 290, y: 146, w: 250, h: 28 };
const UNDER = CHIP.y + CHIP.h;
const FRAME: HudRect = { x: 0, y: 0, w: 1280, h: 720 };

/** A text stub with a fixed 60 x 40 box (arena pops) that records where it is put. */
function fakeText() {
  const t = {
    x: 0, y: 0, visible: true, alpha: 1, originX: 0.5, originY: 0.5, width: 60, height: 40, displayWidth: 60, displayHeight: 40,
  };
  const chain: typeof t = new Proxy(t, {
    get: (o, k: string) =>
      k in o
        ? (o as unknown as Record<string, unknown>)[k]
        : (...a: unknown[]) => {
            if (k === 'setPosition') [o.x, o.y] = [a[0] as number, a[1] as number];
            if (k === 'setOrigin') [o.originX, o.originY] = [a[0] as number, (a[1] ?? a[0]) as number];
            if (k === 'setVisible') o.visible = a[0] as boolean;
            return chain;
          },
  });
  return chain;
}

function fakeScene() {
  const reg = new Map<string, unknown>();
  const avoid: HudRect[][] = [];
  avoid[HUD_AVOID_LUMINANCE] = [CHIP];
  reg.set(HUD_AVOID_KEY, avoid);
  const texts: ReturnType<typeof fakeText>[] = [];
  const scene = {
    add: { text: () => { const t = fakeText(); texts.push(t); return t; } },
    scale: { width: 1280, height: 720 },
    cameras: { main: { zoom: 1, scrollX: 0, scrollY: 0, width: 1280, height: 720 } },
    registry: { get: (k: string) => reg.get(k), set: (k: string, v: unknown) => reg.set(k, v), remove: (k: string) => reg.delete(k) },
  } as unknown as Phaser.Scene;
  return { scene, texts };
}

type Text = ReturnType<typeof fakeText>;
const box = (t: Text): HudRect => ({ x: t.x - t.displayWidth * t.originX, y: t.y - t.displayHeight * t.originY, w: t.displayWidth, h: t.displayHeight });
/** How far a tracked number climbed, and the y it ended at. */
const climb = (boxes: HudRect[]): { by: number; end: number } => {
  const [first, last] = [boxes[0], boxes.at(-1)];
  if (!first || !last) throw new Error('the number never showed');
  return { by: first.y - last.y, end: last.y };
};
const overlaps = (a: HudRect, b: HudRect): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** The box of the number text `i` every 40 ms of `life`. */
function track(step: (d: number) => unknown, t: () => Text | undefined, life: number): HudRect[] {
  const out: HudRect[] = [];
  for (let ms = 0; ms < life - 40; ms += 40) {
    step(40);
    const text = t();
    if (text?.visible) out.push(box(text));
  }
  return out;
}

const arena: [string, number, (p: ReturnType<typeof createNumberPool>, x: number, y: number) => unknown][] = [
  ['plain hit pop', POP_MS, (p, x, y) => p.pop(x, y, 12, 38)],
  ['gold super number', SUPER_NUMBER_MS, (p, x, y) => p.superHit(x, y, 200, 0.3, false)],
];

describe('damage numbers keep off the time-of-day chip (damage-numbers-over-luminance-chip-1229)', () => {
  it.each(arena)('%s: one whose path crosses the chip still floats up, to the chip and no further', (_name, life, hit) => {
    for (const y of [100, 190, 220, 240]) {
      const { scene, texts } = fakeScene();
      const pool = createNumberPool(scene);
      hit(pool, 400, y);
      const boxes = track((d) => pool.step(d), () => texts[0], life);
      for (const b of boxes) expect(overlaps(b, CHIP)).toBe(false);
      expect(climb(boxes).by).toBeGreaterThan(25);
      expect(climb(boxes).end).toBeLessThan(UNDER + 20);
    }
  });

  it.each(arena)('%s: beside the chip or well below it, the number is left alone', (_name, life, hit) => {
    for (const [x, y] of [[800, 220], [400, 400]] as const) {
      const run = (chip: boolean): HudRect[] => {
        const { scene, texts } = fakeScene();
        if (!chip) (scene.registry.get(HUD_AVOID_KEY) as HudRect[][])[HUD_AVOID_LUMINANCE] = [];
        const pool = createNumberPool(scene);
        hit(pool, x, y);
        return track((d) => pool.step(d), () => texts[0], life);
      };
      expect(run(true)).toEqual(run(false));
    }
  });

  it('two plain hits on one spot under the chip do not print over each other', () => {
    const { scene, texts } = fakeScene();
    const pool = createNumberPool(scene);
    pool.pop(400, 200, 12, 38);
    pool.step(440);
    pool.pop(400, 200, 7, 38);
    for (let ms = 0; ms < 160; ms += 20) {
      pool.step(20);
      const [a, b] = texts.map(box);
      if (!a || !b) throw new Error('two numbers expected');
      expect(overlaps(a, b)).toBe(false);
      expect(overlaps(a, CHIP) || overlaps(b, CHIP)).toBe(false);
    }
  });

  it.each([false, true])('scaled and counter numbers in the Hud stay under it too (reduce motion %s)', (reduced) => {
    const { scene, texts } = fakeScene();
    const hud = new HudNumbers(scene, { highContrast: false, reduceMotion: reduced, showNumbers: true } as HudFlags);
    const model = new ArcadeHudModel();
    model.spawn(400, 200, 14, true, false);
    const boxes = track(
      (d) => {
        model.update(d, [0, 0], [0, 0]);
        hud.collectObstacles(undefined, FRAME);
        hud.draw(model, undefined, FRAME, 1, []);
      },
      () => texts[0],
      NUMBER_MS,
    );
    for (const b of boxes) expect(overlaps(b, CHIP)).toBe(false);
    if (reduced) expect(new Set(boxes.map((b) => b.y)).size).toBe(1);
    else expect(climb(boxes).by).toBeGreaterThan(15);
    expect(climb(boxes).end).toBeLessThan(UNDER + 20);
  });
});

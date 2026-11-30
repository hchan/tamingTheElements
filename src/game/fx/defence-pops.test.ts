import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import type { RenderView } from '@core/index';
import { CALLOUT_RECTS_KEY } from '../hud/arcade-hud';
import { createPopBoard, POP_POOL } from './defence-pops';

interface FakeText {
  text: string;
  visible: boolean;
  alpha: number;
  x: number;
  y: number;
  originX: number;
  originY: number;
  displayWidth: number;
  displayHeight: number;
  destroyed: boolean;
  [k: string]: unknown;
}

/** A scene whose Texts chain every setter and keep the few fields the board reads; the registry is a plain map. */
function fakeScene() {
  const made: FakeText[] = [];
  const reg = new Map<string, unknown>();
  const newText = (): FakeText => {
    const o: FakeText = { text: '', visible: true, alpha: 1, x: 0, y: 0, originX: 0.5, originY: 1, displayWidth: 100, displayHeight: 30, destroyed: false };
    const proxy: FakeText = new Proxy(o, {
      get(target, k: string) {
        if (k in target) return target[k];
        if (k === 'destroy') return () => { o.destroyed = true; };
        return (...a: unknown[]) => {
          if (k === 'setText') o.text = a[0] as string;
          else if (k === 'setVisible') o.visible = a[0] as boolean;
          else if (k === 'setAlpha') o.alpha = a[0] as number;
          else if (k === 'setPosition') { o.x = a[0] as number; o.y = a[1] as number; }
          else if (k === 'setOrigin') { o.originX = a[0] as number; o.originY = a[1] as number; }
          return proxy;
        };
      },
    });
    made.push(proxy);
    return proxy;
  };
  const scene = {
    add: { text: () => newText() },
    scale: { width: 1280, height: 720 },
    registry: { get: (k: string) => reg.get(k), set: (k: string, v: unknown) => { reg.set(k, v); }, remove: (k: string) => { reg.delete(k); } },
  } as unknown as Phaser.Scene;
  return { scene, made, reg };
}

const view = { forEachCharacter: () => undefined } as unknown as RenderView;

function board() {
  const s = fakeScene();
  return { ...s, pops: createPopBoard(s.scene, view, () => false) };
}

describe('defence pops board', () => {
  it('spawning past POP_POOL reuses the pool: at most POP_POOL words, the oldest is replaced', () => {
    const { pops, made } = board();
    for (let i = 0; i < POP_POOL + 3; i++) pops.spawn(100 + i * 200, 300, `W${String(i)}`, 0xffffff, false, i);
    expect(made).toHaveLength(POP_POOL);
    const words = pops.words();
    expect(words).toHaveLength(POP_POOL);
    expect(words).not.toContain('W0');
    expect(words).toContain(`W${String(POP_POOL + 2)}`);
  });

  it('reset() hides every pop', () => {
    const { pops } = board();
    pops.spawn(100, 300, 'A', 0xff0000, false, 0);
    pops.spawn(400, 300, 'B', 0x00ff00, true, 1);
    expect(pops.words()).toEqual(['A', 'B']);
    pops.reset();
    expect(pops.words()).toEqual([]);
  });

  it('publish() writes one rect per visible pop under CALLOUT_RECTS_KEY, and destroy() withdraws them', () => {
    const { pops, reg, made } = board();
    pops.spawn(100, 300, 'A', 0xff0000, false, 0);
    pops.spawn(400, 300, 'B', 0x00ff00, false, 1);
    pops.publish();
    const rects = reg.get(CALLOUT_RECTS_KEY) as { x: number; y: number; w: number; h: number }[];
    expect(rects).toHaveLength(2);
    // origin (0.5, 1): x is centred, y is the bottom; each rect is the 100x30 display box
    for (const t of made.slice(0, 2)) expect(rects).toContainEqual({ x: t.x - 50, y: t.y - 30, w: 100, h: 30 });
    pops.reset();
    pops.publish();
    expect(rects).toHaveLength(0);
    pops.spawn(100, 300, 'C', 0xff0000, false, 2);
    pops.destroy();
    expect(reg.has(CALLOUT_RECTS_KEY)).toBe(false);
    expect(made.every((t) => t.destroyed)).toBe(true);
  });
});

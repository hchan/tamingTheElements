import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { SPARK_POOL, createPhaserFxSink } from './phaser-fx-sink';

function fakeScene() {
  const handlers = new Map<string, Array<(...a: number[]) => void>>();
  const circles: Array<{ visible: boolean }> = [];
  const chain = (c: { visible: boolean }) => {
    const o: Record<string, unknown> = {};
    for (const k of ['setDepth', 'setRadius', 'setFillStyle', 'setPosition', 'setAlpha']) o[k] = () => o;
    o.setVisible = (v: boolean) => {
      c.visible = v;
      return o;
    };
    return o;
  };
  const scene = {
    events: {
      on: (e: string, f: () => void) => handlers.set(e, [...(handlers.get(e) ?? []), f]),
      once: (e: string, f: () => void) => handlers.set(e, [...(handlers.get(e) ?? []), f]),
      off: (e: string, f: () => void) => handlers.set(e, (handlers.get(e) ?? []).filter((h) => h !== f)),
    },
    add: {
      circle: () => {
        const c = { visible: true };
        circles.push(c);
        return chain(c);
      },
    },
    cameras: { main: { shake: vi.fn() } },
  };
  return { scene: scene as unknown as Phaser.Scene, handlers, circles };
}

describe('createPhaserFxSink spark pool', () => {
  it('caps live dots at SPARK_POOL, attaches an update listener and releases it when dots expire', () => {
    const { scene, handlers, circles } = fakeScene();
    const sink = createPhaserFxSink(scene, () => undefined, () => ({ x: 0, y: 0, h: 10 }), () => false, () => 0);
    for (let i = 0; i < SPARK_POOL + 10; i++) sink.spark(1, 0xffffff);
    expect(circles.length).toBe(SPARK_POOL);
    expect(handlers.get('update')?.length).toBe(1);
    handlers.get('update')?.[0]?.(0, 10_000);
    expect(handlers.get('update')?.length).toBe(0);
    expect(circles.every((c) => !c.visible)).toBe(true);
  });
});

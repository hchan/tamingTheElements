import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { SPARK_POOL, createSparkPool } from './spark-pool';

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
  };
  return { scene: scene as unknown as Phaser.Scene, handlers, circles };
}

describe('spark pool', () => {
  it('has a capacity of 64', () => {
    expect(SPARK_POOL).toBe(64);
  });

  it('acquires up to capacity, drops extras, and releases and reuses dots after they expire', () => {
    const { scene, handlers, circles } = fakeScene();
    const spawn = createSparkPool(scene, () => false);
    for (let i = 0; i < SPARK_POOL + 10; i++) spawn(0, 0, 5, 5, 0xffffff, 2, 100);
    expect(circles.length).toBe(SPARK_POOL);
    expect(handlers.get('update')?.length).toBe(1);
    handlers.get('update')?.[0]?.(0, 1000);
    expect(handlers.get('update')?.length).toBe(0);
    expect(circles.every((c) => !c.visible)).toBe(true);
    spawn(0, 0, 5, 5, 0xffffff, 2, 100);
    expect(circles.length).toBe(SPARK_POOL);
    expect(circles.filter((c) => c.visible).length).toBe(1);
  });

  it('holds dots while paused', () => {
    const { scene, handlers, circles } = fakeScene();
    const spawn = createSparkPool(scene, () => true);
    spawn(0, 0, 5, 5, 0xffffff, 2, 100);
    handlers.get('update')?.[0]?.(0, 1000);
    expect(handlers.get('update')?.length).toBe(1);
    expect(circles[0]?.visible).toBe(true);
  });
});

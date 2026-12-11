import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { FROST_MARK_MS, FROST_POOL, createFrostLayer } from './frost-view';

function fakeScene(): {
  scene: Phaser.Scene;
  calls: string[];
  made: () => number;
  depth: () => number;
  listeners: (e: string) => number;
  emit: (e: string, ...a: number[]) => void;
} {
  const ls = new Map<string, Set<(...a: number[]) => void>>();
  const calls: string[] = [];
  let made = 0;
  let depth = -1;
  const g: Record<string, unknown> = new Proxy(
    {},
    {
      get: (_t, key: string) => {
        if (key === 'setDepth') return (d: number) => ((depth = d), g);
        return () => (calls.push(key), g);
      },
    },
  );
  const events = {
    on: (e: string, f: (...a: number[]) => void) => ((ls.get(e) ?? ls.set(e, new Set()).get(e))?.add(f), events),
    once: (e: string, f: (...a: number[]) => void) => events.on(e, f),
    off: (e: string, f: (...a: number[]) => void) => (ls.get(e)?.delete(f), events),
  };
  const scene = {
    events,
    add: { graphics: () => (made++, g) },
  } as unknown as Phaser.Scene;
  return {
    scene,
    calls,
    made: () => made,
    depth: () => depth,
    listeners: (e) => ls.get(e)?.size ?? 0,
    emit: (e, ...a) => { [...(ls.get(e) ?? [])].forEach((f) => { f(...a); }); },
  };
}

describe('createFrostLayer', () => {
  it('creates nothing and listens to nothing until the first burst', () => {
    const s = fakeScene();
    const layer = createFrostLayer(s.scene, () => false);
    expect(layer.live()).toBe(0);
    expect(s.made()).toBe(0);
    expect(s.listeners('update')).toBe(0);
  });

  it('a burst draws shards and the marker on one pooled graphics and attaches once', () => {
    const s = fakeScene();
    const layer = createFrostLayer(s.scene, () => false);
    layer.burst(10, 20, 40);
    layer.burst(30, 20, 40);
    expect(s.made()).toBe(1);
    expect(s.depth()).toBe(11);
    expect(layer.live()).toBe(2);
    expect(s.calls).not.toContain('strokeEllipse'); // marker alpha is 0 at age 0
    s.emit('update', 0, 200);
    expect(s.calls).toContain('strokeEllipse');
    expect(s.calls).toContain('fillTriangle');
    expect(s.calls).toContain('fillCircle');
    expect(s.listeners('update')).toBe(1);
  });

  it('caps live bursts at FROST_POOL', () => {
    const s = fakeScene();
    const layer = createFrostLayer(s.scene, () => false);
    for (let i = 0; i < FROST_POOL + 3; i++) layer.burst(i, 0, 10);
    expect(layer.live()).toBe(FROST_POOL);
  });

  it('holds while paused, then expires, clears and detaches when over', () => {
    const s = fakeScene();
    let paused = true;
    const layer = createFrostLayer(s.scene, () => paused);
    layer.burst(0, 0, 10);
    s.emit('update', 0, FROST_MARK_MS);
    expect(layer.live()).toBe(1);
    paused = false;
    s.calls.length = 0;
    s.emit('update', 0, FROST_MARK_MS);
    expect(layer.live()).toBe(0);
    expect(s.calls).toContain('clear');
    expect(s.listeners('update')).toBe(0);
    expect(s.listeners('shutdown')).toBe(0);
  });

  it('shutdown drops bursts and all listeners; a later burst starts afresh', () => {
    const s = fakeScene();
    const layer = createFrostLayer(s.scene, () => false);
    layer.burst(0, 0, 10);
    s.emit('shutdown');
    expect(layer.live()).toBe(0);
    expect(s.listeners('update')).toBe(0);
    expect(s.listeners('destroy')).toBe(0);
    layer.burst(0, 0, 10);
    expect(s.made()).toBe(2);
    expect(s.listeners('update')).toBe(1);
  });
});

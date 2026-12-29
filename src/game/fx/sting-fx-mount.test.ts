import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import type { RenderView } from '@core/index';
import { STING_COUNT, STING_SPRITE, mountStingFx } from './sting-fx';

function harness(): {
  arena: Phaser.Scene;
  view: RenderView;
  setReady: (t: number) => void;
  tick: () => void;
  explodes: number[];
  shutdown: () => void;
  listeners: () => number;
  destroyed: () => boolean;
} {
  const listeners = new Map<string, Set<() => void>>();
  const explodes: number[] = [];
  let destroyed = false;
  const events = {
    on: (e: string, f: () => void) => ((listeners.get(e) ?? listeners.set(e, new Set()).get(e))?.add(f), events),
    once: (e: string, f: () => void) => events.on(e, f),
    off: (e: string, f: () => void) => (listeners.get(e)?.delete(f), events),
  };
  const emitter = {
    setDepth: () => emitter,
    explode: (n: number) => {
      explodes.push(n);
    },
    destroy: () => {
      destroyed = true;
    },
  };
  const gfx = { fillStyle: () => gfx, fillRect: () => gfx, generateTexture: () => gfx, destroy: () => undefined };
  const arena = {
    events,
    textures: { exists: () => true },
    make: { graphics: () => gfx },
    add: { particles: () => emitter },
  } as unknown as Phaser.Scene;
  let ready = 10;
  const view = {
    arcade: () => undefined,
    actionBar: (team: number) => (team === 0 ? { abilities: [{ sprite: STING_SPRITE, readyTick: ready }] } : undefined),
    forEachCharacter: (fn: (c: unknown) => void) => {
      fn({ id: 1, team: 0, flags: 0, x: 0, y: 0, w: 10, h: 10, dir: 0 });
    },
  } as unknown as RenderView;
  const tick = (): void => {
    for (const f of [...(listeners.get('postupdate') ?? [])]) f();
  };
  const shutdown = (): void => {
    for (const f of [...(listeners.get('shutdown') ?? [])]) f();
  };
  return {
    arena,
    view,
    setReady: (t) => {
      ready = t;
    },
    tick,
    explodes,
    shutdown,
    listeners: () => [...listeners.values()].reduce((n, s) => n + s.size, 0),
    destroyed: () => destroyed,
  };
}

describe('mountStingFx', () => {
  it('spawns a full fan only when readyTick rises', () => {
    const h = harness();
    mountStingFx(h.arena, h.view, () => false);
    h.tick(); // first sample, no spawn
    h.tick();
    expect(h.explodes).toEqual([]);
    h.setReady(20);
    h.tick();
    expect(h.explodes).toEqual([STING_COUNT]);
    h.tick();
    expect(h.explodes).toHaveLength(1);
  });
  it('spawns one fan for a cast an online rollback moves a few ticks', () => {
    const h = harness();
    mountStingFx(h.arena, h.view, () => false);
    h.tick();
    h.setReady(200);
    h.tick();
    h.setReady(203);
    h.tick();
    h.setReady(10);
    h.tick();
    h.setReady(200);
    h.tick();
    expect(h.explodes).toEqual([STING_COUNT]);
    h.setReady(400);
    h.tick();
    expect(h.explodes).toHaveLength(2);
  });
  it('spawns fewer rays under reduced motion', () => {
    const h = harness();
    mountStingFx(h.arena, h.view, () => true);
    h.tick();
    h.setReady(20);
    h.tick();
    expect(h.explodes).toEqual([3]);
    expect(3).toBeLessThan(STING_COUNT);
  });
  it('unhooks and destroys the emitter on shutdown', () => {
    const h = harness();
    mountStingFx(h.arena, h.view, () => false);
    h.tick();
    h.setReady(20);
    h.tick();
    h.shutdown();
    expect(h.destroyed()).toBe(true);
    expect(h.listeners()).toBeLessThanOrEqual(1);
  });
});

import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { DEBRIS_MS, DEBRIS_POOL } from './hit-debris';
import { createDebrisLayer } from './hit-debris-view';

/** Minimal chainable emitter (on, once, off, emit) that counts its listeners. */
class Emitter {
  private readonly map = new Map<string, { fn: (...a: unknown[]) => void; once: boolean }[]>();
  on(name: string, fn: (...a: unknown[]) => void): this {
    this.map.set(name, [...(this.map.get(name) ?? []), { fn, once: false }]);
    return this;
  }
  once(name: string, fn: (...a: unknown[]) => void): this {
    this.map.set(name, [...(this.map.get(name) ?? []), { fn, once: true }]);
    return this;
  }
  off(name: string, fn: (...a: unknown[]) => void): this {
    this.map.set(name, (this.map.get(name) ?? []).filter((l) => l.fn !== fn));
    return this;
  }
  emit(name: string, ...args: unknown[]): void {
    const ls = this.map.get(name) ?? [];
    this.map.set(name, ls.filter((l) => !l.once));
    for (const l of ls) l.fn(...args);
  }
  get count(): number {
    let n = 0;
    for (const ls of this.map.values()) n += ls.length;
    return n;
  }
  listeners(name: string): number {
    return (this.map.get(name) ?? []).length;
  }
}

interface Made {
  calls: string[];
}

/** A Graphics whose every method chains; draw calls are recorded until `clear`. */
function fakeGraphics(made: Made[]): unknown {
  const o: Made = { calls: [] };
  const proxy: unknown = new Proxy(o, {
    get(target, key: string) {
      if (key === 'calls') return target.calls;
      return () => {
        if (key === 'clear') target.calls = [];
        else if (key !== 'setName' && key !== 'setDepth') target.calls.push(key);
        return proxy;
      };
    },
  });
  made.push(o);
  return proxy;
}

function setup(held = { v: false }) {
  const events = new Emitter();
  const made: Made[] = [];
  const scene = { events, add: { graphics: () => fakeGraphics(made) } } as unknown as Phaser.Scene;
  const layer = createDebrisLayer(scene, () => held.v);
  return { events, made, layer, held, tick: (delta: number) => { events.emit('update', 0, delta); } };
}

describe('hit debris view', () => {
  it('makes no object and no listener until the first spawn', () => {
    const s = setup();
    expect(s.made).toHaveLength(0);
    expect(s.events.count).toBe(0);
  });

  it('attaches exactly one update listener however many spawns, and shares one Graphics', () => {
    const s = setup();
    s.layer.spawn(10, 10, 1, 'fire', 1);
    s.layer.spawn(20, 10, -1, 'water', 2);
    expect(s.events.listeners('update')).toBe(1);
    expect(s.made).toHaveLength(1);
  });

  it('detaches every listener once the last piece is over, and re-attaches on the next spawn', () => {
    const s = setup();
    s.layer.spawn(10, 10, 1, 'earth', 3);
    s.tick(DEBRIS_MS / 2);
    expect(s.events.listeners('update')).toBe(1);
    s.tick(DEBRIS_MS);
    expect(s.events.count).toBe(0);
    expect(s.made[0]?.calls).toEqual([]);
    s.layer.spawn(10, 10, 1, 'earth', 0);
    expect(s.events.listeners('update')).toBe(1);
    expect(s.made).toHaveLength(1);
  });

  it('never keeps more than DEBRIS_POOL live pieces', () => {
    expect(DEBRIS_POOL).toBe(28);
    const exact = setup();
    for (let i = 0; i < 3; i++) exact.layer.spawn(0, 0, 1, 'fire', 3); // 3 x 8 pieces
    exact.layer.spawn(0, 0, 1, 'fire', 1); // + 4 = 28 = DEBRIS_POOL
    exact.tick(0);
    const over = setup();
    for (let i = 0; i < 10; i++) over.layer.spawn(0, 0, 1, 'fire', 3); // 80 asked for
    over.tick(0);
    expect(over.made[0]?.calls.length).toBeGreaterThan(0);
    expect(over.made[0]?.calls.length).toBe(exact.made[0]?.calls.length);
  });

  it('a piece spawned while paused starts 300 ms in, and a held frame does not age it', () => {
    const held = { v: true };
    const s = setup(held);
    s.layer.spawn(0, 0, 1, 'fire', 1);
    s.tick(1000); // held: no ageing, still drawn
    expect(s.events.listeners('update')).toBe(1);
    expect(s.made[0]?.calls.length).toBeGreaterThan(0);
    held.v = false;
    s.tick(DEBRIS_MS - 300 - 1); // 479 ms in: alive
    expect(s.events.listeners('update')).toBe(1);
    s.tick(1); // 480 ms: over
    expect(s.events.count).toBe(0);
    // Unpaused at spawn it starts at 0, so the same 180 ms leaves it flying.
    const u = setup();
    u.layer.spawn(0, 0, 1, 'fire', 1);
    u.tick(DEBRIS_MS - 300);
    expect(u.events.listeners('update')).toBe(1);
  });

  for (const how of ['shutdown', 'destroy'] as const) {
    it(`${how} clears the pieces and detaches every listener`, () => {
      const s = setup();
      s.layer.spawn(0, 0, 1, 'air', 3);
      expect(s.events.listeners('update')).toBe(1);
      s.events.emit(how);
      expect(s.events.count).toBe(0);
      s.tick(16); // nothing is attached, nothing throws
      s.layer.spawn(0, 0, 1, 'air', 0);
      expect(s.events.listeners('update')).toBe(1);
      s.tick(1);
      expect(s.made).toHaveLength(2); // the Graphics was dropped with the scene event and is made anew
    });
  }
});

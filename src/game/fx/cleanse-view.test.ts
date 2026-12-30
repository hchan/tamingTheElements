import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { EntityFlag, SimEventKind, type RenderCharacter, type RenderView, type SimEvent } from '@core/index';
import { CLEANSE_TICKS } from './cleanse-fx';
import { cleanseState, mountCleanseView } from './cleanse-view';
import { rollbackPlayOnce } from '../net/withdrawn';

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
}

/** A graphics object whose every setter and draw call chains; records destruction. */
function fakeGraphics(made: { destroyed: boolean }[]): unknown {
  const o = { destroyed: false };
  const proxy: unknown = new Proxy(o, {
    get(target, key: string) {
      if (key === 'destroyed') return target.destroyed;
      if (key === 'destroy') return () => { o.destroyed = true; };
      return () => proxy;
    },
  });
  made.push(o);
  return proxy;
}

function fakeScene() {
  const events = new Emitter();
  const made: { destroyed: boolean }[] = [];
  const scene = { events, add: { graphics: () => fakeGraphics(made) } } as unknown as Phaser.Scene;
  return { scene, events, made };
}

const HERO = 3;
let seq = 0;
const cleanse = (tick: number, sourceId = HERO): SimEvent =>
  ({ tick, sourceId, kind: SimEventKind.cleanse, seq: seq++, element: 0 });

function mount(reduceMotion = false) {
  let tick = 100;
  const hero = { id: HERO, element: 'water', x: 200, y: 300, w: 60, h: 120 } as unknown as RenderCharacter;
  const view = {
    get tick() { return tick; },
    forEachCharacter: (fn: (c: RenderCharacter) => void) => { fn(hero); },
  } as unknown as RenderView;
  const arena = fakeScene();
  const prefs = { reduceMotion };
  const consume = mountCleanseView(arena.scene, view, () => prefs);
  return {
    arena, prefs,
    state: () => cleanseState(arena.scene),
    cast: (t: number) => { tick = t; consume([cleanse(t)]); },
    frame: (t: number) => { tick = t; arena.events.emit('postupdate', 0, 16); },
  };
}

describe('cleanse view probe', () => {
  it('has no probe before mount', () => {
    expect(cleanseState(fakeScene().scene)).toBeUndefined();
  });

  it('counts a cast and lists the hero as active', () => {
    const m = mount();
    expect(m.state()).toMatchObject({ started: 0, active: [], parts: 0 });
    m.cast(100);
    m.frame(101);
    const st = m.state();
    expect(st?.started).toBe(1);
    expect(st?.active).toEqual([{ id: HERO, element: 'water', age: 1 }]);
    expect(st?.parts).toBe(1);
  });

  it('starts the effect for an element-2 event whose source is not in the view', () => {
    const arena = fakeScene();
    const empty = { tick: 100, forEachCharacter: () => undefined } as unknown as RenderView;
    const consume = mountCleanseView(arena.scene, empty, () => ({ reduceMotion: false }));
    consume([{ ...cleanse(100, 99), element: 2 }]);
    expect(cleanseState(arena.scene)?.started).toBe(1);
  });

  it('clears the effect after CLEANSE_TICKS view ticks', () => {
    const m = mount();
    m.cast(100);
    m.frame(100 + CLEANSE_TICKS - 1);
    expect(m.state()?.active).toHaveLength(1);
    m.frame(100 + CLEANSE_TICKS);
    expect(m.state()?.active).toEqual([]);
    expect(m.state()?.parts).toBe(0);
    expect(m.state()?.started).toBe(1);
  });

  it('reduced motion sets the flag and draws no more parts', () => {
    // Full motion builds up over the effect, so compare with its busiest frame.
    const full = mount(false);
    full.cast(100);
    let peak = 0;
    for (let t = 101; t < 100 + CLEANSE_TICKS; t++) {
      full.frame(t);
      peak = Math.max(peak, full.state()?.parts ?? 0);
    }
    const calm = mount(true);
    calm.cast(100);
    calm.frame(110);
    expect(full.state()?.reduced).toBe(false);
    expect(calm.state()?.reduced).toBe(true);
    expect(calm.state()?.parts).toBe(10);
    expect(calm.state()?.parts).toBeLessThanOrEqual(peak);
  });

  it('shutdown removes the probe, listeners and graphics', () => {
    const m = mount();
    m.cast(100);
    m.frame(101);
    expect(m.arena.events.count).toBe(4);
    m.arena.events.emit('shutdown');
    expect(m.state()).toBeUndefined();
    expect(m.arena.events.count).toBe(0);
    expect(m.arena.made.length).toBe(2);
    expect(m.arena.made.every((g) => g.destroyed)).toBe(true);
  });
});

describe('cleanse view: a cast an online rollback takes back', () => {
  it('drops the effect it started', () => {
    const arena = fakeScene();
    const hero = { id: HERO, element: 'water', x: 200, y: 300, w: 60, h: 120 } as unknown as RenderCharacter;
    const view = { tick: 100, forEachCharacter: (fn: (c: RenderCharacter) => void) => { fn(hero); } } as unknown as RenderView;
    const consume = mountCleanseView(arena.scene, view, () => ({ reduceMotion: false }));
    const once = rollbackPlayOnce(arena.scene, () => undefined);
    const shown = [cleanse(100)];
    consume(once.fresh(shown));
    arena.events.emit('postupdate', 0, 16);
    expect(cleanseState(arena.scene)?.active).toHaveLength(1);
    once.fresh([], shown);
    arena.events.emit('postupdate', 0, 16);
    expect(cleanseState(arena.scene)).toMatchObject({ active: [], started: 1 });
  });
});

describe('cleanse view: the caster leaves the screen mid-effect (team fights)', () => {
  it.each([['tagged out', EntityFlag.benched], ['knocked out', EntityFlag.dead]])('draws nothing where a %s hero stood', (_how, flag) => {
    const arena = fakeScene();
    const hero = { id: HERO, element: 'water', x: 200, y: 300, w: 60, h: 120, flags: 0 };
    const view = { tick: 100, forEachCharacter: (fn: (c: RenderCharacter) => void) => { fn(hero as unknown as RenderCharacter); } };
    const consume = mountCleanseView(arena.scene, view as unknown as RenderView, () => ({ reduceMotion: false }));
    consume([cleanse(100)]);
    view.tick = 110;
    arena.events.emit('postupdate', 0, 16);
    expect(cleanseState(arena.scene)?.active).toHaveLength(1);
    hero.flags = flag;
    view.tick = 111;
    arena.events.emit('postupdate', 0, 16);
    expect(cleanseState(arena.scene)).toMatchObject({ active: [], parts: 0 });
  });
});

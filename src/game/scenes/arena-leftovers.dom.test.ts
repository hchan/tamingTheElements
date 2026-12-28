// @vitest-environment happy-dom
// The real Arena scene, made and ended many times in one page: listeners, timers, page nodes and sound must not pile up.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RandomBot, TICK_MS } from '@core/index';

vi.mock('phaser', () => {
  class Scene { constructor(public key: string) {} }
  const Phaser = { WEBGL: 2, Scale: { FIT: 3, CENTER_BOTH: 4 }, Scene, Scenes: { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy' } }, Math: {}, Events: {}, GameObjects: {}, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: {}, Cameras: {}, Physics: {} };
  return { default: Phaser, ...Phaser };
});
// The fighter art and the lazy view chunks need a real renderer; each has tests of its own for leaving.
vi.mock('./arena-lazy-views', () => ({ mountLazyViews: vi.fn() }));
vi.mock('./arena-pan-load', () => ({ loadArenaPan: vi.fn() }));

import { fakeCtx, type FakeNode } from '../audio/arcade-audio-testkit';
import { primeSfx } from '../audio/sfx';
import { Arena } from './Arena';
import { demoMatch, DEMO_SETUP } from './arena-logic';
import type { ArenaLaunch } from './launch';

/** Stands in for any Phaser object: every member is another stand-in, every call returns one. */
function anything(overrides: Record<string, unknown> = {}): never {
  const made = new Map<PropertyKey, unknown>(Object.entries(overrides));
  const self: unknown = new Proxy(function stand(): void {}, {
    get: (_t, k) => {
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === 'then') return undefined;
      if (!made.has(k)) made.set(k, anything());
      return made.get(k);
    },
    set: (_t, k, v) => { made.set(k, v); return true; },
    apply: () => self,
  });
  return self as never;
}

/** The listeners now on `target`, counted by wrapping its add and remove. */
function watchListeners(target: Window | Document) {
  const live: { type: string; fn: unknown; capture: boolean }[] = [];
  const add = target.addEventListener.bind(target);
  const remove = target.removeEventListener.bind(target);
  const captureOf = (o: unknown): boolean => (typeof o === 'boolean' ? o : !!(o as { capture?: boolean } | undefined)?.capture);
  const at = (type: string, fn: unknown, o: unknown): number => live.findIndex((l) => l.type === type && l.fn === fn && l.capture === captureOf(o));
  const adds = vi.spyOn(target, 'addEventListener').mockImplementation((type: string, fn: EventListenerOrEventListenerObject, o?: boolean | AddEventListenerOptions) => {
    if (at(type, fn, o) < 0) live.push({ type, fn, capture: captureOf(o) });
    add(type, fn, o);
  });
  const removes = vi.spyOn(target, 'removeEventListener').mockImplementation((type: string, fn: EventListenerOrEventListenerObject, o?: boolean | EventListenerOptions) => {
    const i = at(type, fn, o);
    if (i >= 0) live.splice(i, 1);
    remove(type, fn, o);
  });
  return {
    types: (): string[] => live.map((l) => l.type).sort(),
    restore: (): void => { adds.mockRestore(); removes.mockRestore(); },
  };
}

type Listener = (...args: unknown[]) => void;

/** The part of Phaser's event emitter the Arena uses, with its listeners open to counting. */
function emitter() {
  const subs: { event: string; fn: Listener; once: boolean }[] = [];
  const self = {
    on: (event: string, fn: Listener) => { subs.push({ event, fn, once: false }); return self; },
    once: (event: string, fn: Listener) => { subs.push({ event, fn, once: true }); return self; },
    off: (event: string, fn: Listener) => {
      const i = subs.findIndex((s) => s.event === event && s.fn === fn);
      if (i >= 0) subs.splice(i, 1);
      return self;
    },
    emit: (event: string, ...args: unknown[]): void => {
      for (const s of subs.filter((x) => x.event === event)) {
        if (s.once) self.off(event, s.fn);
        s.fn(...args);
      }
    },
    /** The event of every listener still on. */
    events: (): string[] => subs.map((s) => s.event).sort(),
  };
  return self;
}

/** One page: the game-wide parts (screen scale, game events, registry, sound context) outlive each fight, as in the Board's fights. */
function page() {
  const { ctx, nodes } = fakeCtx();
  const registry = new Map<string, unknown>();
  const size = { width: 1280, height: 720 };
  const scale = Object.assign(emitter(), { ...size, displaySize: size, parentSize: size, setGameSize: (): void => undefined });
  const gameEvents = emitter();
  const gameParts = {
    registry: { set: (k: string, v: unknown) => { registry.set(k, v); }, get: (k: string) => registry.get(k), remove: (k: string) => { registry.delete(k); } },
    sound: { context: ctx },
    scale,
    game: anything({ events: gameEvents, loop: { now: 0, delta: 16 } }),
  };
  return { nodes, speakers: ctx.destination, registry, scale, gameEvents, gameParts };
}

/** A real Arcade fight against the computer, on its own scene event emitter. */
function fight(p: ReturnType<typeof page>) {
  const events = emitter();
  const arena = new Arena();
  Object.assign(arena, {
    ...p.gameParts,
    events,
    add: anything(),
    cameras: anything(),
    textures: anything(),
    scene: anything(),
    cache: { audio: { get: (id: string) => id } },
    input: anything(),
    tweens: anything(),
    time: anything(),
  });
  const launch: ArenaLaunch = { setup: demoMatch(DEMO_SETUP, null, true), enemy: new RandomBot('p2') };
  arena.init(launch);
  arena.create();
  return { arena, events };
}

/** Web Audio nodes with a path to the speakers: what can still be heard. A played-out sample on a cut-off bus cannot. */
function audible(nodes: readonly FakeNode[], speakers: unknown): number {
  const heard = (n: unknown): boolean => n === speakers || [...((n as Partial<FakeNode>).outs ?? [])].some(heard);
  return nodes.filter(heard).length;
}

describe('after many fights in one page', () => {
  let win: ReturnType<typeof watchListeners>;
  let doc: ReturnType<typeof watchListeners>;
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    document.body.replaceChildren();
    primeSfx(); // the menu's one player per page listens for good; it is not the fight's to remove
    win = watchListeners(window);
    doc = watchListeners(document);
  });
  afterEach(() => {
    win.restore();
    doc.restore();
    vi.useRealTimers();
  });

  const press = (code: string): void => { window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code })); };
  /** Three seconds of fight; the key press unlocks the sound, so the stage music plays. */
  const play = (arena: Arena): void => {
    press('KeyD');
    for (let i = 0; i < 150; i++) {
      (arena as unknown as { advance(c: readonly [undefined, undefined]): void }).advance([undefined, undefined]);
      arena.update();
      vi.advanceTimersByTime(TICK_MS);
    }
  };
  const left = (p: ReturnType<typeof page>) => ({
    window: win.types(),
    document: doc.types(),
    scale: p.scale.events(),
    game: p.gameEvents.events(),
    timers: vi.getTimerCount(),
    pageNodes: document.body.querySelectorAll('*').length,
    audible: audible(p.nodes, p.speakers),
    registry: [...p.registry.keys()],
  });
  const NOTHING = { window: [], document: [], scale: [], game: [], timers: 0, pageNodes: 0, audible: 0, registry: [] };

  // The Board stops its fight and then removes it (both events); Versus and leaving destroy the whole game (destroy only).
  it.each([
    ['stopped and removed, mid-play', ['shutdown', 'destroy'], false],
    ['destroyed while playing', ['destroy'], false],
    ['destroyed while paused', ['destroy'], true],
  ] as const)('a fight %s leaves nothing behind, the tenth as the first', (_name, ends, paused) => {
    const p = page();
    const after: ReturnType<typeof left>[] = [];
    for (let i = 0; i < 10; i++) {
      const { arena, events } = fight(p);
      play(arena);
      if (paused) press('Escape');
      // The counts below mean something only if the running fight really holds these.
      const running = left(p);
      expect(running.window).toContain('keydown');
      expect(running.document).toContain('visibilitychange');
      expect(running.scale).toEqual(['resize']);
      expect(running.pageNodes).toBeGreaterThan(0);
      // The stage music's voices, not only the buses.
      expect(p.nodes.filter((n) => n.kind === 'osc').length).toBeGreaterThan(i);
      expect(running.audible).toBeGreaterThan(4);
      if (paused) expect(document.querySelector('[role="dialog"]')).not.toBeNull();
      for (const e of ends) events.emit(e);
      vi.advanceTimersByTime(60_000);
      after.push(left(p));
    }
    expect(after[0]).toEqual(NOTHING);
    expect(after[9]).toEqual(NOTHING);
  });
});

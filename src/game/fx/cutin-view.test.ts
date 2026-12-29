import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { CUTIN_ALPHA, CUTIN_MS, cutinKey, cutinUrl } from './cutin-gate';
import { showCutin } from './cutin-view';
import { TICK_MS } from './super-cinematic';

type Fn = (...a: unknown[]) => void;

/** Minimal emitter (on, once, off, emit) that counts its listeners. */
class Emitter {
  private readonly map = new Map<string, { fn: Fn; once: boolean }[]>();
  on(name: string, fn: Fn): this {
    this.map.set(name, [...(this.map.get(name) ?? []), { fn, once: false }]);
    return this;
  }
  once(name: string, fn: Fn): this {
    this.map.set(name, [...(this.map.get(name) ?? []), { fn, once: true }]);
    return this;
  }
  off(name: string, fn: Fn): this {
    this.map.set(name, (this.map.get(name) ?? []).filter((l) => l.fn !== fn));
    return this;
  }
  emit(name: string, ...args: unknown[]): void {
    const ls = this.map.get(name) ?? [];
    this.map.set(name, ls.filter((l) => !l.once));
    for (const l of ls) l.fn(...args);
  }
  listeners(name: string): number {
    return (this.map.get(name) ?? []).length;
  }
}

interface FakeImage {
  key: string;
  visible: boolean;
  alpha: number;
  width: number;
  height: number;
  scale: number;
  flipX: boolean;
  x: number;
  y: number;
}

function fakeScene(preloaded: string[] = []) {
  const events = new Emitter();
  const loader = new Emitter();
  const have = new Set(preloaded);
  const images: FakeImage[] = [];
  const requested: { key: string; url: string }[] = [];
  let loading = false;
  let starts = 0;
  const scene = {
    events,
    textures: { exists: (k: string) => have.has(k) },
    cameras: { main: { worldView: { x: 0, y: 0, width: 1280, height: 720 } } },
    load: {
      once: (name: string, fn: Fn) => void loader.once(name, fn),
      on: (name: string, fn: Fn) => void loader.on(name, fn),
      off: (name: string, fn: Fn) => void loader.off(name, fn),
      image: (key: string, url: string) => void requested.push({ key, url }),
      isLoading: () => loading,
      start: () => { starts++; loading = true; },
    },
    add: {
      image: (_x: number, _y: number, key: string) => {
        const o: FakeImage = { key, visible: true, alpha: 1, width: 1344, height: 768, scale: 1, flipX: false, x: 0, y: 0 };
        const self = {
          setDepth: () => self,
          setTexture: (k: string) => { o.key = k; return self; },
          setVisible: (v: boolean) => { o.visible = v; return self; },
          setAlpha: (a: number) => { o.alpha = a; return self; },
          setFlipX: (f: boolean) => { o.flipX = f; return self; },
          setScale: (s: number) => { o.scale = s; return self; },
          setPosition: (x: number, y: number) => { o.x = x; o.y = y; return self; },
          get width() { return o.width; },
          get height() { return o.height; },
        };
        images.push(o);
        return self;
      },
    },
  } as unknown as Phaser.Scene;
  return {
    scene, events, images, requested,
    get starts() { return starts; },
    /** The loader finishing `key`: the texture now exists and the one-shot callback fires. */
    fail: (key: string) => { loading = false; loader.emit('loaderror', { key }); },
    loaderListeners: (name: string) => loader.listeners(name),
    finish: (key: string) => { have.add(key); loading = false; loader.emit(`filecomplete-image-${key}`); },
  };
}

function setup(preloaded: string[] = []) {
  const s = fakeScene(preloaded);
  let tick = 100;
  let paused = false;
  const show = (hero: string, from: number, reduced = false, side: -1 | 1 = 1): void => {
    showCutin(s.scene, hero, from, reduced, side, () => tick, () => paused, '/base');
  };
  return {
    s, show,
    setTick: (t: number) => { tick = t; },
    setPaused: (p: boolean) => { paused = p; },
    frame: (delta = 16) => { s.events.emit('update', 0, delta); },
  };
}

describe('showCutin mirroring', () => {
  it('nykra (art runs east) faces the foe: plain for a left caster, flipped for a right caster, and the reused image resets', () => {
    const t = setup([cutinKey('nykra'), cutinKey('curomo')]);
    t.show('nykra', 100, false, -1);
    expect(t.s.images[0]?.flipX).toBe(false);
    t.show('nykra', 100, false, 1);
    expect(t.s.images[0]?.flipX).toBe(true);
    t.show('curomo', 100, false, 1); // art runs west, caster on the right: faces left already
    expect(t.s.images[0]?.flipX).toBe(false);
    t.show('curomo', 100, false, -1);
    expect(t.s.images[0]?.flipX).toBe(true);
  });
});

describe('showCutin lifecycle', () => {
  it('with the texture present: one image, one update listener, shown at alpha 0 on the first frame', () => {
    const t = setup([cutinKey('nykra')]);
    t.show('nykra', 100);
    expect(t.s.images).toHaveLength(1);
    expect(t.s.events.listeners('update')).toBe(1);
    expect(t.s.images[0]).toMatchObject({ key: 'cutin:nykra', visible: true, alpha: 0 });
    // Window covered at the wider-than-screen scale, centred.
    expect(t.s.images[0]?.x).toBe(672);
  });

  it('reuses the runner, image and listener for a second cut-in (no second listener, the texture swaps)', () => {
    const t = setup([cutinKey('nykra'), cutinKey('zephra')]);
    t.show('nykra', 100);
    t.show('zephra', 100);
    expect(t.s.images).toHaveLength(1);
    expect(t.s.images[0]?.key).toBe('cutin:zephra');
    expect(t.s.events.listeners('update')).toBe(1);
    expect(t.s.events.listeners('shutdown')).toBe(1);
  });

  it('fades in on later frames and peaks at CUTIN_ALPHA mid-way', () => {
    const t = setup([cutinKey('nykra')]);
    t.show('nykra', 100);
    t.setTick(110); // 200 ms in: past the fade-in, before the fade-out
    t.frame(0);
    expect(t.s.images[0]?.alpha).toBeCloseTo(CUTIN_ALPHA, 9);
  });

  it('hides the image and removes the update listener once past CUTIN_MS', () => {
    const t = setup([cutinKey('nykra')]);
    t.show('nykra', 100);
    t.setTick(100 + CUTIN_MS / TICK_MS - 1);
    t.frame(0);
    expect(t.s.events.listeners('update')).toBe(1);
    expect(t.s.images[0]?.visible).toBe(true);
    t.setTick(100 + CUTIN_MS / TICK_MS);
    t.frame(0);
    expect(t.s.events.listeners('update')).toBe(0);
    expect(t.s.images[0]?.visible).toBe(false);
  });

  it('frame time runs between ticks but not while paused (view time holds under manual stepping)', () => {
    const a = setup([cutinKey('nykra')]);
    a.show('nykra', 100);
    a.frame(10);
    a.frame(10);
    const running = a.s.images[0]?.alpha ?? 0;
    const b = setup([cutinKey('nykra')]);
    b.show('nykra', 100);
    b.setPaused(true);
    b.frame(10);
    b.frame(10);
    expect(running).toBeGreaterThan(b.s.images[0]?.alpha ?? 0);
  });

  it('a stale cut-in (from at least CUTIN_MS ago) shows nothing: no image, no listener', () => {
    const t = setup([cutinKey('nykra')]);
    t.setTick(100 + CUTIN_MS / TICK_MS);
    t.show('nykra', 100);
    expect(t.s.images).toHaveLength(0);
    expect(t.s.events.listeners('update')).toBe(0);
  });

  it('a missing texture is loaded from the hero url once, and shows only when the load completes', () => {
    const t = setup();
    t.show('nykra', 100);
    expect(t.s.requested).toEqual([{ key: 'cutin:nykra', url: cutinUrl('/base', 'nykra') }]);
    expect(t.s.starts).toBe(1);
    expect(t.s.images).toHaveLength(0);
    expect(t.s.events.listeners('update')).toBe(0);
    t.s.finish('cutin:nykra');
    expect(t.s.images).toHaveLength(1);
    expect(t.s.events.listeners('update')).toBe(1);
  });

  it('a load that completes too late shows nothing', () => {
    const t = setup();
    t.show('nykra', 100);
    t.setTick(100 + CUTIN_MS / TICK_MS + 5);
    t.s.finish('cutin:nykra');
    expect(t.s.images).toHaveLength(0);
    expect(t.s.events.listeners('update')).toBe(0);
  });

  for (const how of ['shutdown', 'destroy'] as const) {
    it(`leaves no listener after the scene's ${how}, and the next cut-in builds a fresh runner`, () => {
      const t = setup([cutinKey('nykra')]);
      t.show('nykra', 100);
      t.s.events.emit(how);
      expect(t.s.events.listeners('update')).toBe(0);
      expect(t.s.events.listeners('shutdown')).toBe(0);
      expect(t.s.events.listeners('destroy')).toBe(0);
      t.show('nykra', 100);
      expect(t.s.images).toHaveLength(2);
      expect(t.s.events.listeners('update')).toBe(1);
    });
  }
});

describe('showCutin load failure', () => {
  it('a failed load is not refetched and leaves no listeners', () => {
    const t = setup();
    t.show('nykra', 100);
    expect(t.s.requested).toHaveLength(1);
    t.s.fail(cutinKey('nykra'));
    t.show('nykra', 100);
    t.show('nykra', 100);
    expect(t.s.requested).toHaveLength(1);
    expect(t.s.loaderListeners(`filecomplete-image-${cutinKey('nykra')}`)).toBe(0);
    expect(t.s.loaderListeners('loaderror')).toBe(0);
  });

  it('a second call while the load is pending adds no second listener or request', () => {
    const t = setup();
    t.show('nykra', 100);
    t.show('nykra', 100);
    expect(t.s.requested).toHaveLength(1);
    expect(t.s.loaderListeners(`filecomplete-image-${cutinKey('nykra')}`)).toBe(1);
  });

  it('shutdown removes pending listeners', () => {
    const t = setup();
    t.show('nykra', 100);
    t.s.events.emit('shutdown');
    expect(t.s.loaderListeners(`filecomplete-image-${cutinKey('nykra')}`)).toBe(0);
    expect(t.s.loaderListeners('loaderror')).toBe(0);
  });
});

describe('showCutin while a picture is still loading', () => {
  it('a second cut-in of the same hero is the one shown when the picture arrives', () => {
    const t = setup();
    t.show('nykra', 100, false, -1);
    t.setTick(140);
    t.show('nykra', 140, false, 1); // too late for the first, in time for this one
    t.s.finish(cutinKey('nykra'));
    expect(t.s.images[0]).toMatchObject({ key: cutinKey('nykra'), visible: true, flipX: true });
  });

  it('a picture that arrives late does not cover the hero who came after', () => {
    const t = setup([cutinKey('curomo')]);
    t.show('nykra', 100);
    t.show('curomo', 100);
    t.s.finish(cutinKey('nykra'));
    expect(t.s.images[0]?.key).toBe(cutinKey('curomo'));
    expect(t.s.events.listeners('update')).toBe(1);
  });
});

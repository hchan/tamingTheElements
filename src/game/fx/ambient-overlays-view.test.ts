import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import type { RenderView } from '@core/index';
import { overlayLayers, strikeTick } from './ambient-overlays';
import { CAMERA_ZOOM_MIN } from './arena-camera';
import { ambientOverlayState, mountAmbientOverlays, setAmbientOverlay } from './ambient-overlays-view';

type Fn = (...a: unknown[]) => void;

/** Minimal chainable event emitter that counts its listeners. */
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
  emit(name: string): void {
    const ls = this.map.get(name) ?? [];
    this.map.set(name, ls.filter((l) => !l.once));
    for (const l of ls) l.fn();
  }
  get count(): number {
    let n = 0;
    for (const ls of this.map.values()) n += ls.length;
    return n;
  }
}

interface FakeEmitter {
  depth: number;
  x: number;
  particleX?: { min: number; max: number };
  started: boolean;
  paused: boolean;
  destroyed: boolean;
}
interface FakeWash {
  y: number;
  height: number;
  visible: boolean;
  alpha: number;
  destroyed: boolean;
}

function fakeScene(): { scene: Phaser.Scene; events: Emitter; emitters: FakeEmitter[]; washes: FakeWash[]; loop: { delta: number }; view: { x: number; width: number } } {
  const worldView = { x: 0, width: 1920 };
  const events = new Emitter();
  const emitters: FakeEmitter[] = [];
  const washes: FakeWash[] = [];
  const loop = { delta: 16 };
  const scene = {
    events,
    game: { loop },
    cameras: { main: { worldView } },
    textures: { exists: () => true },
    add: {
      particles: () => {
        const e: FakeEmitter & Record<string, unknown> = {
          depth: 0,
          x: -1,
          started: false,
          paused: false,
          destroyed: false,
          setDepth(d: number) { e.depth = d; return e; },
          setPosition(x: number) { e.x = x; return e; },
          start() { e.started = true; return e; },
          pause() { e.paused = true; return e; },
          resume() { e.paused = false; return e; },
          destroy() { e.destroyed = true; },
          getAliveParticleCount: () => 0,
        };
        emitters.push(e);
        return e;
      },
      rectangle: (_x: number, y: number, _w: number, h: number) => {
        const r: FakeWash & Record<string, unknown> = {
          y,
          height: h,
          visible: true,
          alpha: 1,
          destroyed: false,
          setOrigin() { return r; },
          setDepth() { return r; },
          setAlpha(a: number) { r.alpha = a; return r; },
          setVisible(v: boolean) { r.visible = v; return r; },
          destroy() { r.destroyed = true; },
        };
        washes.push(r);
        return r;
      },
    },
  };
  return { scene: scene as unknown as Phaser.Scene, events, emitters, washes, loop, view: worldView };
}

const viewAt = (tick: number): RenderView => ({ tick }) as unknown as RenderView;

function strikingSeed(): number {
  let seed = 1;
  while (strikeTick(seed, 0) < 0) seed++;
  return seed;
}

describe('ambient overlays follow the camera', () => {
  it('spawns at the camera scroll and re-aims the band on pan and zoom', () => {
    const { scene, events, emitters, view } = fakeScene();
    view.x = 600;
    view.width = 640;
    mountAmbientOverlays(scene, viewAt(0), 1, () => false);
    setAmbientOverlay(scene, 'rain');
    expect(emitters).toHaveLength(3);
    for (const e of emitters) expect(e.x).toBe(600);
    view.x = 800;
    events.emit('postupdate');
    for (const e of emitters) expect(e.x).toBe(800);
    const narrow = emitters.map((e) => e.particleX);
    view.width = 1280;
    events.emit('postupdate');
    emitters.forEach((e, i) => { expect(e.particleX).not.toEqual(narrow[i]); });
  });
});

describe('ambient overlays view handle', () => {
  it('has no handle before the view mounts', () => {
    const { scene } = fakeScene();
    expect(setAmbientOverlay(scene, 'rain')).toBe(false);
    expect(ambientOverlayState(scene)).toBeUndefined();
  });

  it('mounts idle on clear with no emitters and listens for frames and teardown', () => {
    const { scene, events, emitters } = fakeScene();
    mountAmbientOverlays(scene, viewAt(0), 1, () => false);
    expect(ambientOverlayState(scene)).toMatchObject({ state: 'clear', emitters: 0, flash: 0 });
    expect(emitters).toHaveLength(0);
    expect(events.count).toBe(3);
  });

  it('set builds one started emitter per layer, back haze behind and flecks in front', () => {
    const { scene, emitters } = fakeScene();
    mountAmbientOverlays(scene, viewAt(0), 1, () => false);
    expect(setAmbientOverlay(scene, 'storm')).toBe(true);
    const layers = overlayLayers('storm', false);
    expect(emitters).toHaveLength(layers.length);
    expect(ambientOverlayState(scene)).toMatchObject({ state: 'storm', emitters: layers.length });
    expect(emitters.every((e) => e.started)).toBe(true);
    expect(emitters.map((e) => e.depth < 0)).toEqual(layers.map((l) => l.depth === 'back'));
  });

  it('setting the same state again keeps the emitters; a new state destroys the old ones', () => {
    const { scene, emitters } = fakeScene();
    mountAmbientOverlays(scene, viewAt(0), 1, () => false);
    setAmbientOverlay(scene, 'fog');
    const first = [...emitters];
    setAmbientOverlay(scene, 'fog');
    expect(emitters).toHaveLength(first.length);
    expect(first.some((e) => e.destroyed)).toBe(false);
    setAmbientOverlay(scene, 'clear');
    expect(first).toHaveLength(2);
    expect(first.every((e) => e.destroyed)).toBe(true);
    expect(ambientOverlayState(scene)?.emitters).toBe(0);
  });

  it('reduced motion makes no emitters, and turning it on mid-match clears them on the next frame', () => {
    const a = fakeScene();
    mountAmbientOverlays(a.scene, viewAt(0), 1, () => true);
    setAmbientOverlay(a.scene, 'rain');
    expect(a.emitters).toHaveLength(0);

    const b = fakeScene();
    let reduce = false;
    mountAmbientOverlays(b.scene, viewAt(0), 1, () => reduce);
    setAmbientOverlay(b.scene, 'rain');
    expect(b.emitters).toHaveLength(3);
    reduce = true;
    b.events.emit('postupdate');
    expect(b.emitters.every((e) => e.destroyed)).toBe(true);
    expect(ambientOverlayState(b.scene)?.emitters).toBe(0);
  });

  it('pauses emitters while the sim tick stalls and resumes when it moves', () => {
    const { scene, events, emitters, loop } = fakeScene();
    const view = { tick: 5 };
    mountAmbientOverlays(scene, view as unknown as RenderView, 1, () => false);
    setAmbientOverlay(scene, 'dust');
    loop.delta = 25;
    events.emit('postupdate');
    expect(emitters).toHaveLength(2);
    expect(emitters.every((e) => e.paused)).toBe(true);
    view.tick = 6;
    events.emit('postupdate');
    expect(emitters.every((e) => !e.paused)).toBe(true);
    expect(emitters.some((e) => e.paused)).toBe(false);
  });

  it('draws a lightning wash on a strike tick and hides it after', () => {
    const { scene, events, washes } = fakeScene();
    const seed = strikingSeed();
    const strike = strikeTick(seed, 0);
    const view = { tick: strike };
    mountAmbientOverlays(scene, view as unknown as RenderView, seed, () => false);
    setAmbientOverlay(scene, 'storm');
    events.emit('postupdate');
    expect(washes).toHaveLength(1);
    expect(washes[0]?.visible).toBe(true);
    // The whole zoomed-out view, with room for the camera shake: the camera is centred on 360.
    expect(washes[0]?.y).toBeLessThanOrEqual(360 - 360 / CAMERA_ZOOM_MIN - 15);
    expect((washes[0]?.y ?? 0) + (washes[0]?.height ?? 0)).toBeGreaterThanOrEqual(360 + 360 / CAMERA_ZOOM_MIN + 15);
    expect(ambientOverlayState(scene)).toMatchObject({ flashes: 1 });
    expect(ambientOverlayState(scene)?.flash).toBe(0.3);
    view.tick = strike + 50;
    events.emit('postupdate');
    expect(washes[0]?.visible).toBe(false);
  });

  it.each(['shutdown', 'destroy'])('%s removes listeners, the handle, emitters and the wash', (name) => {
    const { scene, events, emitters, washes } = fakeScene();
    const seed = strikingSeed();
    mountAmbientOverlays(scene, viewAt(strikeTick(seed, 0)), seed, () => false);
    setAmbientOverlay(scene, 'storm');
    events.emit('postupdate');
    expect(washes).toHaveLength(1);
    events.emit(name);
    expect(events.count).toBe(0);
    expect(ambientOverlayState(scene)).toBeUndefined();
    expect(setAmbientOverlay(scene, 'rain')).toBe(false);
    expect(emitters).toHaveLength(3);
    expect(emitters.every((e) => e.destroyed)).toBe(true);
    expect(washes[0]?.destroyed).toBe(true);
  });
});

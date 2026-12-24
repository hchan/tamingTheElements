import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { RING_ART, createRingArt, plateStyle, ringPath } from './status-ring-art';
import { SLOW_PLATE, SLOW_WATER, ringFrame, saturation } from './status-ring';

type Fn = (...a: unknown[]) => void;

const FREEZE = RING_ART[5]?.key ?? '';
const DAZE = RING_ART[10]?.key ?? '';

function fakeScene(preloaded = false) {
  const once = new Map<string, Fn>();
  const on = new Map<string, Fn>();
  const loaded = new Set<string>();
  const queued: string[] = [];
  let starts = 0;
  const scene = {
    textures: { exists: (k: string) => preloaded || loaded.has(k) },
    load: {
      on: (n: string, f: Fn) => { on.set(n, f); },
      off: (n: string) => { on.delete(n); },
      once: (n: string, f: Fn) => { once.set(n, f); },
      image: (k: string, url: string) => { queued.push(`${k}=${url}`); },
      isLoading: () => false,
      start: () => { starts++; },
    },
  };
  return {
    scene: scene as unknown as Phaser.Scene,
    queued,
    starts: () => starts,
    finish: (k: string) => { loaded.add(k); once.get(`filecomplete-image-${k}`)?.(); },
    fail: (k: string) => { on.get('loaderror')?.({ key: k }); },
    handlers: on,
  };
}

describe('ring art path choice', () => {
  it('uses a plate only for a plated status that is ready', () => {
    for (const st of [5, 6, 7, 9, 10]) expect(ringPath(st, 'ready')).toBe('texture');
    for (const s of ['idle', 'loading', 'error', undefined] as const) expect(ringPath(5, s)).toBe('procedural');
    for (const st of [1, 8]) expect(ringPath(st, 'ready')).toBe('procedural');
  });

  it('loads lazily once, falls back until loaded, then switches to the texture', () => {
    const f = fakeScene();
    const art = createRingArt(f.scene, '/base');
    expect(f.queued).toEqual([]);
    expect(art.path(1)).toBe('procedural');
    expect(f.queued).toEqual([]);
    expect(art.path(5)).toBe('procedural');
    expect(art.path(5)).toBe('procedural');
    expect(f.queued).toEqual([`${FREEZE}=/base/assets/img/fx/status/freeze.png`]);
    expect(f.starts()).toBe(1);
    f.finish(FREEZE);
    expect(art.path(5)).toBe('texture');
  });

  it('freeze and daze plates are fetched only when their ring first draws, each once (was the plates-lazy e2e)', () => {
    const f = fakeScene();
    const art = createRingArt(f.scene, '/base');
    expect(f.queued).toEqual([]);
    art.path(5);
    art.path(10);
    art.path(5);
    art.path(10);
    expect(f.queued).toEqual([`${FREEZE}=/base/assets/img/fx/status/freeze.png`, `${DAZE}=/base/assets/img/fx/status/daze.png`]);
    f.finish(FREEZE);
    f.finish(DAZE);
    expect([art.path(5), art.path(10)]).toEqual(['texture', 'texture']);
  });

  it('stays procedural after a load error and never retries', () => {
    const f = fakeScene();
    const art = createRingArt(f.scene, '/');
    expect(art.path(10)).toBe('procedural');
    f.fail(DAZE);
    expect(art.path(10)).toBe('procedural');
    expect(f.queued.length).toBe(1);
    art.dispose();
    expect(f.handlers.has('loaderror')).toBe(false);
  });

  it('uses an already cached texture at once', () => {
    const art = createRingArt(fakeScene(true).scene, '/');
    expect(art.path(5)).toBe('texture');
  });

  it('a plate ring keeps only the timer arc (no rim, no shapes)', () => {
    const body = { x: 100, y: 100, w: 80, h: 160 };
    const base = { status: 5, element: 'fire', id: 1, body, now: 10, alpha: 1, fraction: 0.5, scale: 1, reduced: false, highContrast: false } as const;
    const full = ringFrame(base);
    const plate = ringFrame({ ...base, plate: true });
    expect(plate.segs.length).toBeLessThan(full.segs.length);
    expect(plate.cx).toBe(full.cx);
  });
});

describe('slow plate extras', () => {
  const body = { x: 100, y: 100, w: 80, h: 160 };
  const base = { element: 'water', id: 1, body, now: 10, alpha: 1, fraction: 0.5, scale: 1, reduced: false, highContrast: false, plate: true } as const;
  it('slow plate adds frosted fill, rim, ticks and a glyph in cold desaturated colours; other plates stay timer-only', () => {
    const slow = ringFrame({ ...base, status: 6 });
    expect(slow.segs.some((s) => s.fill && s.color === SLOW_PLATE.fill && s.far)).toBe(true);
    expect(slow.segs.length).toBeGreaterThan(8);
    expect(slow.motes.length).toBeGreaterThan(0);
    for (const s of slow.segs) expect(saturation(s.color)).toBeLessThan(0.6);
    expect(ringFrame({ ...base, status: 5 }).segs.length).toBe(1);
  });
});

describe('slow plate on water', () => {
  const body = { x: 100, y: 100, w: 80, h: 160 };
  const base = { status: 6, element: 'water', id: 1, body, now: 10, alpha: 1, fraction: 0.5, scale: 1, reduced: false, highContrast: false, plate: true } as const;
  it('has a double-width deep teal edge on a navy underlay, a pale highlight, a teal fill and ripples', () => {
    const dry = ringFrame(base);
    const wet = ringFrame({ ...base, water: true });
    const widest = (f: typeof wet): number => Math.max(...f.segs.map((s) => s.width));
    expect(widest(wet)).toBeGreaterThanOrEqual(widest(dry));
    expect(wet.segs.some((s) => s.color === SLOW_WATER.edge && s.under === SLOW_WATER.under)).toBe(true);
    expect(wet.segs.some((s) => s.color === SLOW_WATER.hi)).toBe(true);
    expect(wet.segs.some((s) => s.fill && s.color === SLOW_WATER.fill)).toBe(true);
    expect(wet.segs.filter((s) => s.color === SLOW_WATER.ripple).length).toBe(3);
    const ticks = wet.segs.filter((s) => s.color === SLOW_WATER.tick);
    expect(ticks.length).toBe(12);
    for (const t of ticks) {
      expect(t.width).toBeGreaterThanOrEqual(2);
      const n = t.pts.length;
      expect(Math.hypot((t.pts[n - 2] ?? 0) - (t.pts[0] ?? 0), (t.pts[n - 1] ?? 0) - (t.pts[1] ?? 0))).toBeGreaterThanOrEqual(6);
    }
    expect(wet.segs.some((s) => s.color === SLOW_WATER.edge && s.width >= 3)).toBe(true);
    const calm = ringFrame({ ...base, water: true, reduced: true }).segs.filter((s) => s.color === SLOW_WATER.tick);
    expect(new Set(calm.map((s) => s.alpha)).size).toBe(1);
    expect(new Set(ticks.map((s) => s.alpha)).size).toBeGreaterThan(1);
    expect(dry.segs.some((s) => s.color === SLOW_WATER.tick)).toBe(false);
    for (const s of wet.segs) expect(saturation(s.color)).toBeLessThan(0.6);
  });
});

describe('plate style', () => {
  it('draws slow desaturated amber (warm, not teal) with a dark outline on a water floor, pale teal on fire and earth', () => {
    expect(plateStyle(6, 2)).toEqual({ tint: 0xb4b08c, alpha: 0.5, outlineAlpha: 0.6, outlineScale: 1.04 });
    const tint = plateStyle(6, 2).tint ?? 0;
    expect(tint >> 16).toBeGreaterThan(tint & 255); // warm: red above blue
    expect(saturation(tint)).toBeLessThan(0.4);
    // Hue at least 15 degrees from the earth ring brown (0xc89650, about 34 degrees).
    const hue = (c: number): number => {
      const r = c >> 16, g = (c >> 8) & 255, b = c & 255;
      return (60 * (g - b)) / (Math.max(r, g, b) - Math.min(r, g, b));
    };
    expect(Math.abs(hue(tint) - hue(0xc89650))).toBeGreaterThanOrEqual(15);
    // And clearly lighter than the earth brown (relative luminance, 0-255).
    const lum = (c: number): number => 0.2126 * (c >> 16) + 0.7152 * ((c >> 8) & 255) + 0.0722 * (c & 255);
    expect(lum(tint) - lum(0xc89650)).toBeGreaterThanOrEqual(15);
    for (const stage of [0, 4]) expect(plateStyle(6, stage).tint).toBeUndefined();
    // Fire and earth floors: pale frosted teal with a dark outline copy (the blue-grey plate sank into them).
    for (const stage of [1, 3]) {
      const st = plateStyle(6, stage);
      expect(st).toEqual({ tint: 0xc4d6da, alpha: 0.6, outlineAlpha: 0.55, outlineScale: 1.04 });
      expect(saturation(st.tint ?? 0)).toBeLessThan(0.6);
    }
    for (const st of [5, 7, 9, 10]) expect(plateStyle(st, 2)).toEqual({ tint: undefined, alpha: 0.85, outlineAlpha: undefined, outlineScale: 1 });
  });
});

import type Phaser from 'phaser';
import { describe, expect, it, vi } from 'vitest';
import { CHIP_RECTS_KEY, type HudRect } from '../hud/arcade-hud';
import type { Particle } from './weather-fx';
import { hex } from './color-css';
import type { WeatherParts } from './weather-paint';
import {
  BADGE_X, BAR_H, CHARGE_BAR_W, GLYPH, NOTCHES, SKY_BADGE_TOP,
  createHudBoxes, createWeatherPaint, glyph, layoutSkyBadge, paintBadge, paintCharge, paintParticle, plate,
} from './weather-paint';

/** A Graphics that records the name of every draw call (all setters chain). */
function recorder(): { g: Phaser.GameObjects.Graphics; calls: string[] } {
  const calls: string[] = [];
  const g: unknown = new Proxy({}, {
    get: (_t, key: string) => (...a: unknown[]) => {
      calls.push(`${key}:${a.join(',')}`);
      return g;
    },
  });
  return { g: g as Phaser.GameObjects.Graphics, calls };
}

/** The one Scene cast: tests pass minimal stubs where a Phaser.Scene is typed. */
const asScene = (stub: object): Phaser.Scene => stub as unknown as Phaser.Scene;

const count = (calls: string[], name: string): number => calls.filter((c) => c.startsWith(`${name}:`)).length;

describe('weather paint helpers', () => {
  it('formats a colour as #rrggbb', () => {
    expect(hex(0x0a0b0c)).toBe('#0a0b0c');
    expect(hex(0xffffff)).toBe('#ffffff');
  });

  it('plate is opaque with a white edge in high contrast only', () => {
    const a = recorder();
    plate(a.g, 1, 2, 3, 4, false);
    const b = recorder();
    plate(b.g, 1, 2, 3, 4, true);
    expect(a.calls).toEqual(['fillStyle:986379,0.68', 'fillRect:1,2,3,4', 'lineStyle:1,4866613,0.7', 'strokeRect:1,2,3,4']);
    expect(b.calls[0]).toBe('fillStyle:986379,0.9');
    expect(b.calls[2]).toBe('lineStyle:1,16777215,1');
  });

  it('paintBadge draws the plate, glyph, bar and NOTCHES - 1 notches, and returns the colour', () => {
    const { g, calls } = recorder();
    const color = paintBadge(g, 2, 0x336699, 10, 20, 100, 30, 40, true);
    expect(color).toBe(0x336699);
    expect(count(calls, 'lineBetween')).toBe(NOTCHES - 1);
    expect(calls).toContain(`fillRect:10,${String(20 + 30 + 2)},40,${String(BAR_H)}`);
    expect(paintBadge(recorder().g, 2, 0x336699, 10, 20, 100, 30, 40, false)).not.toBe(0x336699);
  });

  it('paintCharge fills the bar in gold when ready, steel otherwise, notched in quarters', () => {
    const idle = recorder();
    paintCharge(idle.g, 100, 20, 50, false, 1, false);
    const ready = recorder();
    paintCharge(ready.g, 100, 20, CHARGE_BAR_W, true, 0.5, false);
    expect(idle.calls).toContain('fillStyle:7309206,1');
    expect(ready.calls).toContain('fillStyle:11769427,1');
    expect(count(idle.calls, 'lineBetween')).toBe(3);
    expect(ready.calls.some((c) => c.startsWith('lineStyle:2,16777215,0.5'))).toBe(true);
  });

  it('paintParticle skips the sun, rims grains and strokes streaks', () => {
    const grain: Particle = { x: 1, y: 2, dx: 0, dy: 0, r: 3, a: 1 };
    const streak: Particle = { x: 1, y: 2, dx: 5, dy: 6, r: 0, a: 1 };
    const sun = recorder();
    paintParticle(sun.g, 1, 0xffffff, grain, 1);
    expect(sun.calls).toEqual([]);
    const sand = recorder();
    paintParticle(sand.g, 3, 0xffffff, grain, 1);
    expect(count(sand.calls, 'fillCircle')).toBe(2);
    const rain = recorder();
    paintParticle(rain.g, 2, 0xffffff, streak, 1);
    expect(count(rain.calls, 'lineBetween')).toBe(2);
  });

  it('glyph draws a different shape per weather', () => {
    const shapes = [1, 2, 3, 4, 5].map((k) => {
      const r = recorder();
      glyph(r.g, k, 0, 0, 0xffffff);
      return r.calls.join('|');
    });
    expect(new Set(shapes).size).toBe(5);
    expect(GLYPH).toBeGreaterThan(0);
  });

  it('createHudBoxes publishes the shown boxes in slot 2 and reads the status chips back', () => {
    const store = new Map<string, unknown>();
    const hud = asScene({ registry: { get: (k: string) => store.get(k), set: (k: string, v: unknown) => void store.set(k, v) } });
    const { chipBox, badgeBox, statusChips, publish } = createHudBoxes(hud);
    publish(true, false, 20);
    const all = store.get(CHIP_RECTS_KEY) as HudRect[][];
    expect(all[2]).toEqual([chipBox]);
    expect(chipBox.h).toBe(20 + BAR_H + 12);
    badgeBox.w = 50;
    publish(true, true, 20);
    expect(all[2]).toEqual([chipBox, badgeBox]);
    expect(statusChips()).toEqual([[], []]);
  });

  it('layoutSkyBadge centres the badge in its fixed place and records its box', () => {
    const box = { x: 0, y: 0, w: 0, h: 0 };
    const r = layoutSkyBadge(box, 84, 20);
    expect(r).toEqual({ x: BADGE_X - 50, w: 100 });
    expect(box).toEqual({ x: r.x, y: SKY_BADGE_TOP, w: 100, h: 22 });
  });
});

/** A chainable stand-in for a Graphics or Text (every setter returns it; text has a fixed size). */
function stub(): Record<string, unknown> {
  const o: Record<string, unknown> = { width: 60, height: 20, visible: false, text: '' };
  return new Proxy(o, {
    get: (t, k: string) => (k in t ? t[k] : (...a: unknown[]) => {
      if (k === 'setText') t.text = a[0];
      if (k === 'setVisible') t.visible = a[0];
      return t.self;
    }),
  });
}

describe('createWeatherPaint view object', () => {
  const make = (): { v: ReturnType<typeof createWeatherPaint>; p: WeatherParts; wp: { set: ReturnType<typeof vi.fn>; setWindow: ReturnType<typeof vi.fn> } } => {
    const store = new Map<string, unknown>();
    const hud = asScene({ registry: { get: (k: string) => store.get(k), set: (k: string, x: unknown) => void store.set(k, x) } });
    const wp = { set: vi.fn(), setWindow: vi.fn(), setFade: vi.fn(), setFrozen: vi.fn() };
    const parts = Object.fromEntries(['sky', 'fall', 'badge', 'label', 'call', 'bar', 'chip', 'sbadge', 'slabel'].map((k) => {
      const o = stub();
      o.self = o;
      return [k, o];
    })) as unknown as WeatherParts;
    const v = createWeatherPaint(asScene({ cameras: { main: { worldView: { x: 700, width: 640 } } } }), hud, wp as never, () => undefined, { reduced: false, highContrast: false });
    return { v, p: parts, wp };
  };

  it('drawCharge caches by charge: a repeat paints nothing, a change repaints', () => {
    const { v, p } = make();
    v.drawCharge(p, 600, 0);
    expect(v.drawn.charge).toBe(600);
    expect(v.drawn.chargeText).not.toBe('');
    const text = v.drawn.chargeText;
    v.drawCharge(p, 600, 0);
    expect(v.drawn.chargeText).toBe(text);
    v.drawCharge(p, 300, 0);
    expect(v.drawn.charge).toBe(300);
    expect(v.drawn.chargeFill).toBeLessThan(CHARGE_BAR_W);
  });

  it('hands the arena camera window to the textured particles (they follow the pan camera)', () => {
    const { v, p, wp } = make();
    v.drawWeather(p, 2, 10, 150, 0, 0);
    expect(wp.set.mock.calls[0]?.[3]).toEqual({ scrollX: 700, viewW: 640 });
    expect(wp.setWindow).toHaveBeenCalledWith({ scrollX: 700, viewW: 640 });
  });

  it('drawBadge records the label, fill and box; drawWeather sets the kind, tint and particles', () => {
    const { v, p, wp } = make();
    v.drawWeather(p, 2, 10, 150, 0, 0);
    expect(v.drawn.kind).toBe(2);
    expect(v.drawn.label).not.toBe('');
    expect(v.drawn.tint).toBeGreaterThan(0);
    expect(v.drawn.particles).toBeGreaterThan(0);
    expect(v.badgeBox.w).toBeGreaterThan(0);
    expect(wp.set).toHaveBeenCalledWith(2, false, expect.any(Number), { scrollX: 700, viewW: 640 });
  });

  // Rain, sand, gale and eclipse paths repeat every 1280 to 1600 px, the arena is 1920: without a repeat its right side stayed dry.
  it.each([2, 3, 4, 5])('weather %i reaches the right edge of a wide view panned to the far side of the arena', (kind) => {
    const { p } = make();
    const fall = recorder();
    const hud = asScene({ registry: { get: () => undefined, set: () => undefined } });
    const wp = { set: vi.fn(), setWindow: vi.fn(), setFade: vi.fn(), setFrozen: vi.fn() };
    const view = createWeatherPaint(asScene({ cameras: { main: { worldView: { x: 200, width: 1720 } } } }), hud, wp as never, () => undefined, { reduced: false, highContrast: false });
    const xs: number[] = [];
    for (let t = 0; t < 200; t += 20) view.drawWeather({ ...p, fall: fall.g }, kind, t, 150, 0, 0);
    for (const c of fall.calls) {
      const [name, args = ''] = c.split(':');
      if (name === 'lineBetween' || name === 'fillCircle') xs.push(Number(args.split(',')[0]));
    }
    // No dry strip in the visible window (200 to 1920): the eclipse's ten motes leave about 300 px between clusters.
    const marks = [200, ...xs.filter((x) => x > 200 && x < 1920).sort((a, b) => a - b), 1920];
    const widest = Math.max(...marks.slice(1).map((x, i) => x - (marks[i] ?? x)));
    expect(widest).toBeLessThan(360);
  });

  it('reduced motion draws no particles, and drawCall hides a finished line', () => {
    const { v, p } = make();
    v.flags.reduced = true;
    v.drawWeather(p, 3, 10, 150, 0, 0);
    expect(v.drawn.particles).toBe(0);
    (p.call as unknown as { visible: boolean }).visible = true;
    v.drawCall(p, 10_000, 1, 0, false);
    expect((p.call as unknown as { visible: boolean }).visible).toBe(false);
  });
});

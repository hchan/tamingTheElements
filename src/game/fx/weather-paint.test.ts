import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { CHIP_RECTS_KEY, type HudRect } from '../hud/arcade-hud';
import type { Particle } from './weather-fx';
import {
  BADGE_SHIFT, BADGE_X, BADGE_Y, BAR_H, CHARGE_BAR_W, GLYPH, NOTCHES,
  createHudBoxes, glyph, hex, layoutSkyBadge, paintBadge, paintCharge, paintParticle, plate,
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
    const hud = { registry: { get: (k: string) => store.get(k), set: (k: string, v: unknown) => void store.set(k, v) } } as unknown as Phaser.Scene;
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

  it('layoutSkyBadge centres the badge in the cast badge slot and records its box', () => {
    const box = { x: 0, y: 0, w: 0, h: 0 };
    const r = layoutSkyBadge(box, [[], []], 84, 20);
    expect(r.w).toBe(100);
    expect(r.x).toBe(BADGE_X + BADGE_SHIFT - 50);
    expect(r.top).toBe(BADGE_Y - 4);
    expect(box).toEqual({ x: r.x, y: r.top, w: 100, h: 28 });
  });
});

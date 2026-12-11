import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { CALL_TICKS, FLASH_TICKS, barFlashRect, callFit, callPose, pillFrame, type Bar } from './tag-fx';
import { PILL_BAR_H, PILL_W, tagPill } from './slim-hud';
import { HUD_EDGE_DIM, HUD_INK } from './hud-math';
import {
  CALL_MARGIN, GOLD, clampCall, cloneOf, drawActiveFrame, drawBarFlash, drawChevron, drawFlashes, drawTagPill, poseCall, publishCallRect,
  type Flash, type HudBox,
} from './tag-view-draw';

type Call = [string, ...unknown[]];

/** Recording Graphics: every method appends [name, ...args] and chains. */
function recorder(): { g: Phaser.GameObjects.Graphics; calls: Call[] } {
  const calls: Call[] = [];
  const g: unknown = new Proxy({}, { get: (_t, key: string) => (...a: unknown[]) => { calls.push([key, ...a]); return g; } });
  return { g: g as Phaser.GameObjects.Graphics, calls };
}

interface FakeText { x: number; y: number; width: number; scaleX: number; alpha: number; visible: boolean }
/** A Text stand-in: displayWidth follows the live scale, setters chain. */
function fakeText(width: number, over: Partial<FakeText> = {}): { t: Phaser.GameObjects.Text; s: FakeText } {
  const s: FakeText = { x: 640, y: 100, width, scaleX: 1, alpha: 1, visible: true, ...over };
  const t = {
    get x() { return s.x; }, set x(v: number) { s.x = v; },
    get y() { return s.y; },
    get width() { return s.width; },
    get visible() { return s.visible; },
    get scaleX() { return s.scaleX; },
    get displayWidth() { return s.width * s.scaleX; },
    get displayHeight() { return 30; },
    setScale(v: number) { s.scaleX = v; return t; },
    setAlpha(v: number) { s.alpha = v; return t; },
    setVisible(v: boolean) { s.visible = v; return t; },
  };
  return { t: t as unknown as Phaser.GameObjects.Text, s };
}

describe('tag-view-draw', () => {
  it('drawActiveFrame: dark rim plus ochre line, or one white line in high contrast', () => {
    const bar: Bar = { minX: 120, maxX: 580, y: 20, line: 16 };
    const frame = [118, 9, 464, 22];
    const a = recorder();
    drawActiveFrame(a.g, bar, false);
    expect(a.calls).toEqual([['lineStyle', 3, HUD_INK, 0.85], ['strokeRect', ...frame], ['lineStyle', 1, GOLD, 0.9], ['strokeRect', ...frame]]);
    const b = recorder();
    drawActiveFrame(b.g, bar, true);
    expect(b.calls).toEqual([['lineStyle', 3, 0xffffff, 1], ['strokeRect', ...frame]]);
  });

  it('drawChevron: shadow triangle then white (gold after a KO) triangle', () => {
    const a = recorder();
    drawChevron(a.g, 100, 50, false);
    expect(a.calls).toEqual([
      ['fillStyle', 0x000000, 0.6], ['fillTriangle', 84, 26, 116, 26, 100, 46],
      ['fillStyle', 0xffffff, 1], ['fillTriangle', 88, 28, 112, 28, 100, 42],
    ]);
    const b = recorder();
    drawChevron(b.g, 100, 50, true);
    expect(b.calls[2]).toEqual(['fillStyle', GOLD, 1]);
  });

  it('drawBarFlash: wash and glint only when positive, rim always', () => {
    const rect: HudBox = { x: 10, y: 20, w: 100, h: 20 };
    const r = barFlashRect(0, rect);
    const on = recorder();
    drawBarFlash(on.g, 0, { wash: 0.2, color: 0xabcdef, width: 3, rim: 0.5, glintX: 7, glintW: 9 }, rect);
    expect(on.calls.map((c) => c[0])).toEqual(['fillStyle', 'fillRect', 'fillStyle', 'fillRect', 'lineStyle', 'strokeRect']);
    expect(on.calls[0]).toEqual(['fillStyle', 0xffffff, 0.2]);
    expect(on.calls[1]).toEqual(['fillRect', r.x, r.y, r.w, r.h]);
    expect(on.calls[3]).toEqual(['fillRect', r.x + 7, r.y, 9, r.h]);
    expect(on.calls[4]).toEqual(['lineStyle', 3, 0xabcdef, 0.5]);
    expect(on.calls[5]).toEqual(['strokeRect', r.x, r.y, r.w, r.h]);
    const off = recorder();
    drawBarFlash(off.g, 0, { wash: 0, color: 0xabcdef, width: 3, rim: 0.5, glintX: 0, glintW: 0 }, rect);
    expect(off.calls.map((c) => c[0])).toEqual(['lineStyle', 'strokeRect']);
  });

  it('drawTagPill: ready is a solid gold bar, charging is dashed ash, high contrast is white', () => {
    const pill = tagPill(0);
    const pf = pillFrame(0);
    const ready = recorder();
    drawTagPill(ready.g, 0, 1, false);
    expect(ready.calls).toEqual([
      ['fillStyle', HUD_INK, 0.6], ['fillRect', pf.x, pf.y, pf.w, pf.h],
      ['lineStyle', 1, GOLD, 0.9], ['strokeRect', pf.x, pf.y, pf.w, pf.h],
      ['fillStyle', HUD_INK, 0.75], ['fillRect', pill.x, pill.barY, PILL_W, PILL_BAR_H],
      ['fillStyle', GOLD, 0.85], ['fillRect', pill.x, pill.barY, PILL_W, PILL_BAR_H],
      ['lineStyle', 1, HUD_EDGE_DIM, 1], ['strokeRect', pill.x, pill.barY, PILL_W, PILL_BAR_H],
    ]);
    const half = recorder();
    drawTagPill(half.g, 0, 0.5, false);
    expect(half.calls[2]).toEqual(['lineStyle', 1, HUD_EDGE_DIM, 0.9]);
    expect(half.calls[6]).toEqual(['lineStyle', PILL_BAR_H, 0xcfc4a8, 0.6]);
    const lines = half.calls.filter((c) => c[0] === 'lineBetween');
    expect(lines.length).toBeGreaterThan(0);
    for (const l of lines) {
      expect(l[2]).toBe(pill.barY + PILL_BAR_H / 2);
      expect(l[4]).toBe(pill.barY + PILL_BAR_H / 2);
      expect(l[3] as number).toBeLessThanOrEqual(pill.x + 0.5 * PILL_W);
    }
    const hc = recorder();
    drawTagPill(hc.g, 0, 1, true);
    expect(hc.calls[2]).toEqual(['lineStyle', 2, 0xffffff, 0.9]);
    expect(hc.calls[6]).toEqual(['fillStyle', 0xffffff, 0.85]);
  });

  it('drawFlashes: a live flash draws wash, ring, halo and rim; an expired one is dropped and its ghost destroyed', () => {
    let destroyed = 0;
    const out = { img: { destroy: () => { destroyed++; } }, x: 0, y: 0, h: 100 } as unknown as NonNullable<Flash['out']>;
    const live: Flash = { x: 300, y: 200, h: 100, team: 0, from: 10, ko: false };
    const dead: Flash = { x: 1, y: 2, h: 100, team: 1, from: -1000, ko: true, out };
    const flashes = [dead, live];
    const { g, calls } = recorder();
    drawFlashes(g, flashes, 15, false);
    expect(flashes).toEqual([live]);
    expect(destroyed).toBe(1);
    // t = 5 (< 14 and < 25)
    expect(calls.map((c) => c[0])).toEqual([
      'fillStyle', 'fillCircle', 'lineStyle', 'strokeCircle', 'fillStyle', 'fillEllipse', 'lineStyle', 'strokeCircle', 'lineStyle', 'strokeCircle',
    ]);
    expect(calls[1]).toEqual(['fillCircle', 300, 200, 50]);
    expect(calls[2]?.[2]).toBe(0xf1e8cf);
    expect(calls[5]).toEqual(['fillEllipse', 300, 200, 80, 105]);
    expect(calls[9]).toEqual(['strokeCircle', 300, 200, 50]);
  });

  it('drawFlashes: KO ring is ochre, and a flash at FLASH_TICKS draws nothing and is removed', () => {
    const ko = recorder();
    drawFlashes(ko.g, [{ x: 0, y: 0, h: 10, team: 0, from: 0, ko: true }], 1, false);
    expect(ko.calls[2]?.[2]).toBe(GOLD);
    const late: Flash[] = [{ x: 0, y: 0, h: 10, team: 0, from: 0, ko: false }];
    const none = recorder();
    drawFlashes(none.g, late, FLASH_TICKS, false);
    expect(none.calls).toEqual([]);
    expect(late).toEqual([]);
  });

  it('clampCall keeps the call inside the margins and shrinks an over-wide one', () => {
    const left = fakeText(200, { x: 0 });
    clampCall(left.t);
    expect(left.s.x).toBe(CALL_MARGIN + 100);
    const right = fakeText(200, { x: 1280 });
    clampCall(right.t);
    expect(right.s.x).toBe(1280 - CALL_MARGIN - 100);
    const mid = fakeText(200, { x: 640 });
    clampCall(mid.t);
    expect(mid.s.x).toBe(640);
    const wide = fakeText(2000, { x: 640 });
    clampCall(wide.t);
    expect(wide.s.scaleX).toBeCloseTo((1280 - 2 * CALL_MARGIN) / 2000, 10);
    expect(wide.s.x).toBe(640);
  });

  it('publishCallRect mirrors a visible call and zeroes the width when gone', () => {
    const rect: HudBox = { x: 1, y: 2, w: 5, h: 5 };
    publishCallRect(rect, fakeText(100, { x: 400, y: 100 }).t);
    expect(rect).toEqual({ x: 350, y: 85, w: 100, h: 30 });
    publishCallRect(rect, fakeText(100, { visible: false }).t);
    expect(rect.w).toBe(0);
    publishCallRect(rect, undefined);
    expect(rect.w).toBe(0);
  });

  it('poseCall: held parks it invisible, live ages follow callPose, and the end hides it', () => {
    const held = fakeText(100);
    poseCall(held.t, 0, true, false, false);
    expect(held.s.alpha).toBe(0);
    expect(held.s.scaleX).toBe(callFit(100, callPose(0, false, false).scale, false));
    const mid = fakeText(100);
    poseCall(mid.t, 10, false, false, false);
    expect(mid.s.alpha).toBe(callPose(10, false, false).alpha);
    expect(mid.s.scaleX).toBe(callFit(100, callPose(10, false, false).scale, false));
    expect(mid.s.visible).toBe(true);
    const over = fakeText(100);
    poseCall(over.t, CALL_TICKS, false, false, false);
    expect(over.s.visible).toBe(false);
  });
});

describe('cloneOf', () => {
  it('copies the source transform onto a hidden FILL-tinted image just behind it and returns its spot', () => {
    const log: Call[] = [];
    const img: unknown = new Proxy({}, { get: (_t, key: string) => (...a: unknown[]) => { log.push([key, ...a]); return img; } });
    let added: unknown[] = [];
    const scene = { add: { image: (...a: unknown[]) => { added = a; return img; } } } as unknown as Phaser.Scene;
    const src = {
      x: 300, y: 420, depth: 5, flipX: true, scaleX: 1.5, scaleY: 2, rotation: 0.25, originX: 0.5, originY: 1,
      texture: { key: 'hero' }, frame: { name: 'idle_3' },
    } as unknown as Phaser.GameObjects.Image;
    const out = cloneOf(scene, src, 96);
    expect(added).toEqual([300, 420, 'hero', 'idle_3']);
    expect(log).toEqual([
      ['setOrigin', 0.5, 1], ['setFlipX', true], ['setScale', 1.5, 2], ['setRotation', 0.25], ['setDepth', 4.9],
      ['setTint', 0xcfe3ff], ['setTintMode', 1], ['setAlpha', 0],
    ]);
    expect(out.img).toBe(img);
    expect([out.x, out.y, out.h]).toEqual([300, 420, 96]);
  });
});

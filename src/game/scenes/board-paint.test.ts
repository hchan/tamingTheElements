import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));

import type Phaser from 'phaser';
import { PieceLabelPool, paintItems } from './board-paint';
import { itemStyle, type DrawItem } from '../app/board-draw';
import { labelColor, type PieceLabel } from '../app/board-piece-label';

interface FakeText {
  setOrigin: () => FakeText; setDepth: () => FakeText; setText: (s: string) => FakeText;
  setColor: (c: string) => FakeText; setPosition: (x: number, y: number) => FakeText; setVisible: (v: boolean) => FakeText;
  destroy: () => void;
  text: string; color: string; visible: boolean; x: number; y: number; destroyed: boolean;
}

function fakeText(): FakeText {
  const t: FakeText = {
    text: '', color: '', visible: false, x: 0, y: 0, destroyed: false,
    setOrigin: () => t, setDepth: () => t,
    setText: (s) => { t.text = s; return t; },
    setColor: (c) => { t.color = c; return t; },
    setPosition: (x, y) => { t.x = x; t.y = y; return t; },
    setVisible: (v) => { t.visible = v; return t; },
    destroy: () => { t.destroyed = true; },
  };
  return t;
}

function fakeScene() {
  const made: FakeText[] = [];
  const text = vi.fn(() => { const t = fakeText(); made.push(t); return t; });
  return { scene: { add: { text } } as unknown as Phaser.Scene, made, text };
}

function fakeGfx() {
  const calls: string[] = [];
  const rec = (name: string) => vi.fn((...a: unknown[]) => { calls.push(`${name}(${a.join(',')})`); return g; });
  const g = {
    clear: rec('clear'), fillStyle: rec('fillStyle'), fillRect: rec('fillRect'), fillEllipse: rec('fillEllipse'),
    lineStyle: rec('lineStyle'), strokeRect: rec('strokeRect'), strokeEllipse: rec('strokeEllipse'),
  };
  return { g: g as unknown as Phaser.GameObjects.Graphics, m: g, calls };
}

const label = (id: number, text: string, color: string): PieceLabel => ({ pieceId: id, cx: 10 * id, cy: 20 * id, text, color, ring: 0x112233, size: 40 });

describe('PieceLabelPool', () => {
  it('reuses Text objects across frames', () => {
    const { scene, text } = fakeScene();
    const pool = new PieceLabelPool(scene);
    const { g } = fakeGfx();
    const ls = [label(1, 'AAA', '#fff'), label(2, 'BBB', '#000')];
    pool.sync(g, ls);
    expect(text).toHaveBeenCalledTimes(2);
    pool.sync(g, ls);
    expect(text).toHaveBeenCalledTimes(2);
  });

  it('creates only the missing Text when the piece count grows', () => {
    const { scene, text } = fakeScene();
    const pool = new PieceLabelPool(scene);
    const { g } = fakeGfx();
    pool.sync(g, [label(1, 'AAA', '#fff')]);
    pool.sync(g, [label(1, 'AAA', '#fff'), label(2, 'BBB', '#fff')]);
    expect(text).toHaveBeenCalledTimes(2);
  });

  it('hides spare labels when the piece count drops and shows them again later', () => {
    const { scene, made } = fakeScene();
    const pool = new PieceLabelPool(scene);
    const { g } = fakeGfx();
    const three = [label(1, 'AAA', '#fff'), label(2, 'BBB', '#fff'), label(3, 'CCC', '#fff')];
    pool.sync(g, three);
    expect(made.map((t) => t.visible)).toEqual([true, true, true]);
    pool.sync(g, three.slice(0, 1));
    expect(made.map((t) => t.visible)).toEqual([true, false, false]);
    expect(made.some((t) => t.destroyed)).toBe(false);
    pool.sync(g, three);
    expect(made.map((t) => t.visible)).toEqual([true, true, true]);
    expect(made).toHaveLength(3);
  });

  it('sets text, colour and position from the label and strokes one ring each', () => {
    const { scene, made } = fakeScene();
    const pool = new PieceLabelPool(scene);
    const { g, m } = fakeGfx();
    // Light side (0) and dark side (1) pieces get the contrasting label colours from board-piece-label.
    pool.sync(g, [label(1, 'EMB', labelColor(0)), label(2, 'TID', labelColor(1))]);
    expect(labelColor(0)).not.toBe(labelColor(1));
    expect(made[0]).toMatchObject({ text: 'EMB', color: labelColor(0), x: 10, y: 20 });
    expect(made[1]).toMatchObject({ text: 'TID', color: labelColor(1), x: 20, y: 40 });
    expect(m.lineStyle).toHaveBeenCalledWith(2, 0x112233, 1);
    expect(m.strokeEllipse).toHaveBeenCalledTimes(2);
    expect(m.strokeEllipse).toHaveBeenCalledWith(10, 20, 40, 40, 24);
  });

  it('destroy destroys every Text and empties the pool', () => {
    const { scene, made, text } = fakeScene();
    const pool = new PieceLabelPool(scene);
    const { g } = fakeGfx();
    pool.sync(g, [label(1, 'AAA', '#fff')]);
    pool.destroy();
    expect(made[0]?.destroyed).toBe(true);
    pool.sync(g, [label(1, 'AAA', '#fff')]);
    expect(text).toHaveBeenCalledTimes(2);
  });
});

describe('paintItems', () => {
  const rect = { x: 100, y: 200, w: 50, h: 50 };
  const point: DrawItem = { kind: 'point', rect, color: 0xaa0000, element: 'fire' };
  const piece: DrawItem = { kind: 'piece', rect, color: 0x00bb00, text: 'x 1', pieceId: 1, side: 0 };

  it('clears first, then fills a point inset as a square with its outline', () => {
    const { g, m, calls } = fakeGfx();
    paintItems(g, [point]);
    const st = itemStyle(point);
    const d = 50 * st.inset;
    expect(calls[0]).toBe('clear()');
    expect(m.fillStyle).toHaveBeenCalledWith(0xaa0000, st.alpha);
    expect(m.fillRect).toHaveBeenCalledWith(100 + d, 200 + d, 50 - 2 * d, 50 - 2 * d);
    expect(m.fillEllipse).not.toHaveBeenCalled();
    expect(m.lineStyle).toHaveBeenCalledWith(3, st.outline, 1);
    expect(m.strokeRect).toHaveBeenCalledWith(100 + d, 200 + d, 50 - 2 * d, 50 - 2 * d);
  });

  it('fills a piece as an inset ellipse with the side outline', () => {
    const { g, m } = fakeGfx();
    paintItems(g, [piece]);
    const st = itemStyle(piece);
    const d = 50 * st.inset;
    expect(m.fillStyle).toHaveBeenCalledWith(0x00bb00, 1);
    expect(m.fillEllipse).toHaveBeenCalledWith(125, 225, 50 - 2 * d, 50 - 2 * d, 24);
    expect(m.strokeEllipse).toHaveBeenCalledWith(125, 225, 50 - 2 * d, 50 - 2 * d, 24);
    expect(m.fillRect).not.toHaveBeenCalled();
    expect(m.lineStyle).toHaveBeenCalledWith(3, 0x24202c, 1);
  });

  it('draws cursor white and target in its own colour as stroked rects only', () => {
    const { g, m } = fakeGfx();
    paintItems(g, [{ kind: 'cursor', rect, color: 0x123456 }, { kind: 'target', rect, color: 0x654321 }]);
    expect(m.lineStyle).toHaveBeenNthCalledWith(1, 3, 0xffffff, 1);
    expect(m.lineStyle).toHaveBeenNthCalledWith(2, 3, 0x654321, 1);
    expect(m.strokeRect).toHaveBeenCalledTimes(2);
    expect(m.fillStyle).not.toHaveBeenCalled();
  });

  it('draws reach half transparent with no outline', () => {
    const { g, m } = fakeGfx();
    paintItems(g, [{ kind: 'reach', rect, color: 0x777777, contest: false }]);
    expect(m.fillStyle).toHaveBeenCalledWith(0x777777, 0.5);
    expect(m.fillRect).toHaveBeenCalledWith(100, 200, 50, 50);
    expect(m.lineStyle).not.toHaveBeenCalled();
  });
});

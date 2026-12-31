import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));

import type Phaser from 'phaser';
import { PieceLabelPool, paintItems, paintOverlay } from './board-paint';
import type { DrawItem } from '../app/board-draw';
import { labelColor, type PieceLabel } from '../app/board-piece-label';
import { setSavedPrefs } from '../platform/a11y/prefs';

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
  const faces: ReturnType<typeof fakeImage>[] = [];
  const image = vi.fn((_x: number, _y: number, key: string) => { const f = fakeImage(key); faces.push(f); return f; });
  const installed = new Set<string>();
  const textures = { exists: (k: string) => installed.has(k) };
  return { scene: { add: { text, image }, textures } as unknown as Phaser.Scene, made, text, faces, image, installed };
}

function fakeImage(key: string) {
  const f = {
    key, size: 0, x: 0, y: 0, visible: true, destroyed: false,
    setDepth: () => f, setTexture: (k: string) => { f.key = k; return f; }, setDisplaySize: (w: number) => { f.size = w; return f; },
    setPosition: (x: number, y: number) => { f.x = x; f.y = y; return f; }, setVisible: (v: boolean) => { f.visible = v; return f; }, destroy: () => { f.destroyed = true; },
  };
  return f;
}

function fakeGfx() {
  const calls: string[] = [];
  const rec = (name: string) => vi.fn((...a: unknown[]) => { calls.push(`${name}(${a.join(',')})`); return g; });
  const g = {
    clear: rec('clear'), fillStyle: rec('fillStyle'), fillRect: rec('fillRect'), fillEllipse: rec('fillEllipse'),
    lineStyle: rec('lineStyle'), strokeRect: rec('strokeRect'), strokeEllipse: rec('strokeEllipse'), fillCircle: rec('fillCircle'),
    beginPath: rec('beginPath'), moveTo: rec('moveTo'), lineTo: rec('lineTo'), closePath: rec('closePath'), fillPath: rec('fillPath'), strokePath: rec('strokePath'),
  };
  return { g: g as unknown as Phaser.GameObjects.Graphics, m: g, calls };
}

const label = (id: number, text: string, color: string): PieceLabel => ({ pieceId: id, cx: 10 * id, cy: 20 * id, text, color, side: 0, element: 'fire', ring: 0x112233, size: 40 });

describe('hero element mark', () => {
  it('draws a different shape per element in one colour, so the token never rests on colour alone', () => {
    const shapes = (['fire', 'water', 'air', 'earth'] as const).map((element) => {
      const { g, calls } = fakeGfx();
      paintOverlay(g, [], -1, [{ ...label(1, 'AAA', '#fff'), element }]);
      return calls.join(';');
    });
    expect(new Set(shapes).size).toBe(4);
    for (const s of shapes) expect(s).toContain('fillCircle(24.4,34.4,');
  });
});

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
    expect(m.strokeEllipse).toHaveBeenCalledWith(10, 20, 30, 30, 24);
  });

  it('shows the installed portrait instead of the letters, and the letters again if the art is gone', () => {
    const { scene, made, faces, image, installed } = fakeScene();
    const pool = new PieceLabelPool(scene);
    const { g } = fakeGfx();
    const withArt: PieceLabel = { ...label(1, 'FIA', '#fff'), portrait: 'map:fiaraLarge' };
    const face = 'board:face:map:fiaraLarge:0:34';
    installed.add('map:fiaraLarge').add(face);
    pool.sync(g, [withArt]);
    pool.sync(g, [withArt]);
    expect(image).toHaveBeenCalledTimes(1);
    expect(made).toHaveLength(0);
    expect(faces[0]).toMatchObject({ key: face, size: 34, x: 10, y: 20, visible: true });
    installed.clear();
    pool.sync(g, [withArt]);
    expect(faces[0]?.visible).toBe(false);
    expect(made[0]).toMatchObject({ text: 'FIA', visible: true });
    pool.sync(g, []);
    expect(made[0]?.visible).toBe(false);
    pool.destroy();
    expect(faces[0]?.destroyed).toBe(true);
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

  it('clears first, then draws a point as a diamond with its element mark and four corner wedges', () => {
    const { g, m, calls } = fakeGfx();
    paintItems(g, [point]);
    expect(calls[0]).toBe('clear()');
    expect(m.fillPath).toHaveBeenCalledTimes(6);
    expect(m.fillRect).not.toHaveBeenCalled();
    expect(m.fillEllipse).not.toHaveBeenCalled();
  });

  it('draws side 0 as a round token and side 1 as a shield, each with an ink outline', () => {
    const round = fakeGfx();
    paintItems(round.g, [piece]);
    expect(round.m.fillStyle).toHaveBeenCalledWith(0x00bb00, 1);
    expect(round.m.fillEllipse).toHaveBeenCalledWith(125, 225, 45, 45, 32);
    expect(round.m.strokeEllipse).toHaveBeenCalledWith(125, 225, 45, 45, 32);
    expect(round.m.fillPath).not.toHaveBeenCalled();
    const shield = fakeGfx();
    paintItems(shield.g, [{ ...piece, side: 1 }]);
    expect(shield.m.fillEllipse).not.toHaveBeenCalled();
    expect(shield.m.fillPath).toHaveBeenCalledTimes(2);
    expect(shield.m.strokePath).toHaveBeenCalledTimes(1);
    expect(shield.m.moveTo).toHaveBeenCalledWith(125 - 0.46 * 45 * 1.07, 225 - 0.46 * 45 * 1.07);
  });

  it('grows the selected token and frames its square in gold, just outside it', () => {
    const main = fakeGfx();
    paintItems(main.g, [piece], 1);
    expect(main.m.fillRect).toHaveBeenCalledWith(100, 200, 50, 50);
    const [, , d] = main.m.strokeEllipse.mock.calls[0] ?? [];
    expect(d).toBeCloseTo(45 * 1.08);
    const over = fakeGfx();
    paintOverlay(over.g, [piece], 1);
    expect(over.m.lineStyle).toHaveBeenLastCalledWith(4.2 * 0.625, 0xf2c14e, 1);
    expect(over.m.strokeRect).toHaveBeenLastCalledWith(97.1875, 197.1875, 55.625, 55.625);
    paintOverlay(over.g, [piece]);
    expect(over.calls.at(-1)).toBe('clear()');
  });

  const target: DrawItem = { kind: 'target', rect, color: 0x654321 };

  it('draws a frame and dot on an empty target, and only the frame on a power point so its element shows', () => {
    const empty = fakeGfx();
    paintItems(empty.g, [target]);
    expect(empty.m.fillEllipse).toHaveBeenCalledTimes(1);
    expect(empty.m.strokeRect).toHaveBeenCalledTimes(1);
    const held = fakeGfx();
    paintItems(held.g, [point, target]);
    expect(held.m.strokeRect).toHaveBeenCalledTimes(1);
    expect(held.m.fillEllipse).not.toHaveBeenCalled();
  });

  it('badges a contest target with crossed swords in the overlay, not in the board graphics', () => {
    const main = fakeGfx();
    paintItems(main.g, [piece, target]);
    expect(main.m.fillCircle).not.toHaveBeenCalled();
    expect(main.m.strokeRect).not.toHaveBeenCalled();
    const over = fakeGfx();
    paintOverlay(over.g, [piece, target]);
    expect(over.m.fillCircle).toHaveBeenCalledWith(150 - 19 * 0.625, 200 + 19 * 0.625, 17 * 0.625);
    expect(over.m.strokePath).toHaveBeenCalledTimes(4);
    const empty = fakeGfx();
    paintOverlay(empty.g, [target]);
    expect(empty.calls).toEqual(['clear()']);
  });

  it('draws the cursor as a white frame', () => {
    const { g, m } = fakeGfx();
    paintItems(g, [{ kind: 'cursor', rect, color: 0x123456 }]);
    expect(m.lineStyle).toHaveBeenNthCalledWith(1, 3.125, 0xffffff, 1);
    expect(m.strokeRect).toHaveBeenCalledWith(100, 200, 50, 50);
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

describe('paintItems in high contrast', () => {
  const rect = { x: 0, y: 0, w: 80, h: 80 };
  const INK = 0x0a0806;
  const WHITE = 0xffffff;
  const target: DrawItem = { kind: 'target', rect, color: 0x654321 };

  it('draws a legal move as a white frame and dot, each on a wider ink one', () => {
    const { g, calls } = fakeGfx();
    paintItems(g, [target], -1, true);
    expect(calls.slice(1)).toEqual([
      `lineStyle(9,${String(INK)},1)`, 'strokeRect(6,6,68,68)',
      `lineStyle(4,${String(WHITE)},1)`, 'strokeRect(6,6,68,68)',
      `fillStyle(${String(INK)},1)`, 'fillEllipse(40,40,22,22,24)',
      `fillStyle(${String(WHITE)},1)`, 'fillEllipse(40,40,16,16,24)',
    ]);
  });

  it('puts each element mark in solid white on an ink disc', () => {
    const { g, calls } = fakeGfx();
    paintItems(g, [{ kind: 'cell', rect, color: 0x123456, cx: 0, cy: 0 }], -1, true);
    const disc = calls.indexOf('fillCircle(12,12,11)');
    expect(calls[disc - 1]).toBe(`fillStyle(${String(INK)},1)`);
    expect(calls[disc + 1]).toBe(`fillStyle(${String(WHITE)},1)`);
  });

  it('brackets the four corners of a reach square, over any token on it', () => {
    const { g, m, calls } = fakeGfx();
    const reach: DrawItem = { kind: 'reach', rect, color: 0x777777, contest: true };
    const piece: DrawItem = { kind: 'piece', rect, color: 0x00bb00, text: 'x 1', pieceId: 1, side: 0 };
    paintItems(g, [reach, piece], -1, true);
    expect(m.strokePath).toHaveBeenCalledTimes(8);
    expect(m.moveTo).toHaveBeenCalledWith(22, 6);
    expect(m.lineTo).toHaveBeenCalledWith(6, 6);
    expect(m.lineTo).toHaveBeenCalledWith(74, 58);
    expect(calls.indexOf('moveTo(22,6)')).toBeGreaterThan(calls.indexOf('strokeEllipse(40,40,72,72,32)'));
    expect(calls).toContain(`lineStyle(4,${String(WHITE)},1)`);
  });

  it('takes the saved High contrast choice when the Board passes none', () => {
    setSavedPrefs({ highContrast: true });
    const on = fakeGfx();
    paintItems(on.g, [target]);
    setSavedPrefs({});
    expect(on.m.lineStyle).toHaveBeenCalledWith(4, WHITE, 1);
    const off = fakeGfx();
    paintItems(off.g, [target]);
    expect(off.m.lineStyle).not.toHaveBeenCalledWith(4, WHITE, 1);
  });
});

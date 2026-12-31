import type Phaser from 'phaser';
import type { BoardBand } from '../../core';
import { BAND_COLORS, itemStyle, tokenOutline, tokenScale, type DrawItem } from '../app/board-draw';
import { tokenText, type PieceLabel } from '../app/board-piece-label';
import { elementMark } from '../hud/element-mark';
import { HUD_FONT } from '../hud/hud-ctx';
import { getPrefs } from '../platform/a11y/prefs';
import { faceTexture } from './board-face';

const INK = 0x0a0806;
const BONE = 0xe0d8c6;
const GOLD = 0xf2c14e;
const WHITE = 0xffffff;
/** Share of the token diameter the portrait fills; the rest is the side-coloured ring. */
const FACE = 0.86;

type Graphics = Phaser.GameObjects.Graphics;
type Item<K extends DrawItem['kind']> = Extract<DrawItem, { kind: K }>;
type Outline = readonly (readonly [number, number])[];

/** Traces a closed outline given as fractions of `d` round (cx, cy). */
function trace(g: Graphics, pts: Outline, cx: number, cy: number, d: number): void {
  g.beginPath();
  pts.forEach(([px, py], i) => { if (i === 0) g.moveTo(cx + px * d, cy + py * d); else g.lineTo(cx + px * d, cy + py * d); });
  g.closePath();
}

/** Fills or strokes a side's token shape. */
export function token(g: Graphics, side: 0 | 1, cx: number, cy: number, d: number, how: 'fill' | 'stroke'): void {
  const pts = tokenOutline(side);
  if (pts === undefined) {
    if (how === 'fill') g.fillEllipse(cx, cy, d, d, 32);
    else g.strokeEllipse(cx, cy, d, d, 32);
    return;
  }
  trace(g, pts, cx, cy, d);
  if (how === 'fill') g.fillPath();
  else g.strokePath();
}

const pairs = (flat: readonly number[]): Outline => Array.from({ length: flat.length / 2 }, (_, i) => [flat[2 * i] ?? 0, flat[2 * i + 1] ?? 0] as const);

/** The element's silhouette (same shapes as the HUD chips), so a square never rests on colour alone. */
function drawMark(g: Graphics, element: BoardBand, cx: number, cy: number, r: number, color: number, alpha: number): void {
  const mark = elementMark(element, r);
  g.fillStyle(color, alpha);
  if (mark.kind === 'circle') { g.fillCircle(cx, cy, mark.r); return; }
  if (mark.kind === 'poly') {
    trace(g, pairs(mark.pts), cx, cy, 1);
    g.fillPath();
    if (mark.hole !== undefined) {
      g.fillStyle(INK, alpha);
      trace(g, pairs(mark.hole), cx, cy, 1);
      g.fillPath();
    }
    return;
  }
  g.lineStyle(Math.max(1, r * 0.3), color, alpha);
  for (const run of mark.runs) {
    g.beginPath();
    pairs(run).forEach(([x, y], i) => { if (i === 0) g.moveTo(cx + x, cy + y); else g.lineTo(cx + x, cy + y); });
    g.strokePath();
  }
}

function bandOfColor(color: number): BoardBand {
  return (Object.keys(BAND_COLORS) as BoardBand[]).find((e) => BAND_COLORS[e] === color) ?? 'void';
}

/** A square: a tint over the floor art, an ink grid line and a small element mark in the corner (high contrast: white on an ink disc). */
function paintCell(g: Graphics, it: Item<'cell'>, u: number, contrast: boolean): void {
  const { x, y, w, h } = it.rect;
  g.fillStyle(it.color, 0.2);
  g.fillRect(x, y, w, h);
  g.lineStyle(Math.max(1, 1.5 * u), INK, 0.75);
  g.strokeRect(x, y, w, h);
  if (contrast) {
    g.fillStyle(INK, 1);
    g.fillCircle(x + 12 * u, y + 12 * u, 11 * u);
  }
  drawMark(g, bandOfColor(it.color), x + 12 * u, y + 12 * u, 7 * u, contrast ? WHITE : BONE, contrast ? 1 : 0.75);
}

function paintPiece(g: Graphics, it: Item<'piece'>, u: number, selected: boolean): void {
  const { x, y, w, h } = it.rect;
  const st = itemStyle(it);
  const cx = x + w / 2;
  const cy = y + h / 2;
  const d = w * (1 - 2 * st.inset) * tokenScale(it.side, selected);
  if (selected) {
    g.fillStyle(GOLD, 0.45);
    g.fillRect(x, y, w, h);
  }
  g.fillStyle(INK, 0.55);
  token(g, it.side, cx + 2 * u, cy + 4 * u, d, 'fill');
  g.fillStyle(it.color, st.alpha);
  token(g, it.side, cx, cy, d, 'fill');
  g.lineStyle(Math.max(2, 2.5 * u), st.outline ?? INK, 1);
  token(g, it.side, cx, cy, d, 'stroke');
}

/** A power point: a gold diamond bearing its element. Its corner wedges (`paintWedges`) stay visible round a token. */
function paintPoint(g: Graphics, it: Item<'point'>, u: number): void {
  const { x, y, w, h } = it.rect;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const d = w * (1 - 2 * itemStyle(it).inset);
  const diamond: Outline = [[0, -0.6], [0.6, 0], [0, 0.6], [-0.6, 0]];
  g.fillStyle(GOLD, 0.95);
  trace(g, diamond, cx, cy, d);
  g.fillPath();
  g.lineStyle(Math.max(2, 2.5 * u), INK, 1);
  trace(g, diamond, cx, cy, d);
  g.strokePath();
  drawMark(g, it.element, cx, cy, d * 0.24, it.color, 1);
}

function paintWedges(g: Graphics, it: Item<'point'>, u: number): void {
  const { x, y, w, h } = it.rect;
  const arm = 17 * u;
  const near = 2 * u;
  for (const [px, sx] of [[x + near, 1], [x + w - near, -1]] as const) {
    for (const [py, sy] of [[y + near, 1], [y + h - near, -1]] as const) {
      const wedge: Outline = [[px, py], [px + sx * arm, py], [px, py + sy * arm]];
      g.fillStyle(GOLD, 1);
      trace(g, wedge, 0, 0, 1);
      g.fillPath();
      g.lineStyle(Math.max(1, 1.5 * u), INK, 1);
      trace(g, wedge, 0, 0, 1);
      g.strokePath();
    }
  }
}

/** Where the selected piece may step: a frame, with a dot unless a power point's diamond already marks the square. High contrast: white on ink. */
function paintTarget(g: Graphics, it: Item<'target'>, u: number, onPoint: boolean, contrast: boolean): void {
  const { x, y, w, h } = it.rect;
  const lines = contrast ? ([[9, INK, 1], [4, WHITE, 1]] as const) : ([[3, BONE, 0.95]] as const);
  for (const [width, color, alpha] of lines) {
    g.lineStyle(Math.max(2, width * u), color, alpha);
    g.strokeRect(x + 6 * u, y + 6 * u, w - 12 * u, h - 12 * u);
  }
  if (onPoint) return;
  const dots = contrast ? ([[22, INK, 1], [16, WHITE, 1]] as const) : ([[16, BONE, 0.9]] as const);
  for (const [size, color, alpha] of dots) {
    g.fillStyle(color, alpha);
    g.fillEllipse(x + w / 2, y + h / 2, size * u, size * u, 24);
  }
}

/** High contrast: corner brackets mark a square in reach by shape, as its green or red tint is faint on the floor art. */
function paintReachCorners(g: Graphics, it: Item<'reach'>, u: number): void {
  const { x, y, w, h } = it.rect;
  const near = 6 * u;
  const arm = 16 * u;
  for (const [width, color] of [[8, INK], [4, WHITE]] as const) {
    g.lineStyle(Math.max(2, width * u), color, 1);
    for (const [px, sx] of [[x + near, 1], [x + w - near, -1]] as const) {
      for (const [py, sy] of [[y + near, 1], [y + h - near, -1]] as const) {
        g.beginPath();
        g.moveTo(px + sx * arm, py);
        g.lineTo(px, py);
        g.lineTo(px, py + sy * arm);
        g.strokePath();
      }
    }
  }
}

/** The picked square's gold frame, just outside the square so the white cursor on its edge stays visible. */
function paintSelection(g: Graphics, it: Item<'piece'>, u: number): void {
  const { x, y, w, h } = it.rect;
  const out = 4.5 * u;
  for (const [width, color] of [[7, INK], [4.2, GOLD]] as const) {
    g.lineStyle(Math.max(2, width * u), color, 1);
    g.strokeRect(x - out, y - out, w + 2 * out, h + 2 * out);
  }
}

/** A square that starts a contest: gold crossed swords on a dark disc, inset in the square's top right corner. */
function paintContest(g: Graphics, it: Item<'target'>, u: number): void {
  const cx = it.rect.x + it.rect.w - 19 * u;
  const cy = it.rect.y + 19 * u;
  g.fillStyle(INK, 1);
  g.fillCircle(cx, cy, 17 * u);
  g.lineStyle(Math.max(1, 2 * u), GOLD, 1);
  g.strokeEllipse(cx, cy, 29 * u, 29 * u, 32);
  g.lineStyle(Math.max(2, 3 * u), GOLD, 1);
  g.fillStyle(GOLD, 1);
  for (const s of [1, -1]) {
    for (const [x1, y1, x2, y2] of [[-8, 8, 8, -8], [-8, 2, -2, 8]] as const) {
      g.beginPath();
      g.moveTo(cx + s * x1 * u, cy + y1 * u);
      g.lineTo(cx + s * x2 * u, cy + y2 * u);
      g.strokePath();
    }
    g.fillCircle(cx - s * 8 * u, cy + 8 * u, 2.2 * u);
  }
}

function paintCursor(g: Graphics, it: Item<'cursor'>, u: number): void {
  const { x, y, w, h } = it.rect;
  g.lineStyle(Math.max(2, 5 * u), 0xffffff, 1);
  g.strokeRect(x, y, w, h);
  g.lineStyle(Math.max(1, 2 * u), INK, 1);
  g.strokeRect(x + 4 * u, y + 4 * u, w - 8 * u, h - 8 * u);
}

const unit = (items: readonly DrawItem[]): number => (items.find((i) => i.kind !== 'band')?.rect.w ?? 80) / 80;
const at = (i: DrawItem): string => `${String(i.rect.x)},${String(i.rect.y)}`;
const squares = (items: readonly DrawItem[], kind: DrawItem['kind']): ReadonlySet<string> => new Set(items.filter((i) => i.kind === kind).map(at));

/** Paints the draw list into one Graphics (cleared first), over the floor art. `selected` is the picked piece id. View only. */
export function paintItems(g: Graphics, items: readonly DrawItem[], selected = -1, contrast = getPrefs().highContrast): void {
  g.clear();
  const u = unit(items);
  const taken = squares(items, 'piece');
  const points = squares(items, 'point');
  for (const it of items) if (it.kind === 'cell') paintCell(g, it, u, contrast);
  for (const it of items) {
    if (it.kind !== 'band') continue;
    const d = 1.5 * u;
    g.lineStyle(Math.max(1, 3 * u), it.color, 0.95);
    g.strokeRect(it.rect.x + d, it.rect.y + d, it.rect.w - 2 * d, it.rect.h - 2 * d);
  }
  for (const it of items) {
    if (it.kind === 'reach') {
      g.fillStyle(it.color, itemStyle(it).alpha);
      g.fillRect(it.rect.x, it.rect.y, it.rect.w, it.rect.h);
    } else if (it.kind === 'point') paintPoint(g, it, u);
    else if (it.kind === 'piece') paintPiece(g, it, u, it.pieceId === selected);
    else if (it.kind === 'target' && !taken.has(at(it))) paintTarget(g, it, u, points.has(at(it)), contrast);
  }
  // After the tokens, so a reach square that holds a piece keeps its corners.
  if (contrast) for (const it of items) if (it.kind === 'reach') paintReachCorners(g, it, u);
  for (const it of items) if (it.kind === 'point') paintWedges(g, it, u);
  for (const it of items) if (it.kind === 'cursor') paintCursor(g, it, u);
}

/** The hero's element silhouette on an ink disc at the token's lower right, over the portrait. */
function paintHeroMark(g: Graphics, l: PieceLabel): void {
  const cx = l.cx + l.size * 0.36;
  const cy = l.cy + l.size * 0.36;
  g.fillStyle(INK, 1);
  g.fillCircle(cx, cy, l.size * 0.18);
  drawMark(g, l.element, cx, cy, l.size * 0.12, BONE, 1);
}

/** The marks that sit above tokens and cursor, in their own Graphics (cleared first): each hero's element, the picked square and each contest badge. */
export function paintOverlay(g: Graphics, items: readonly DrawItem[], selected = -1, labels: readonly PieceLabel[] = []): void {
  g.clear();
  const u = unit(items);
  const taken = squares(items, 'piece');
  for (const it of items) {
    if (it.kind === 'piece' && it.pieceId === selected) paintSelection(g, it, u);
    else if (it.kind === 'target' && taken.has(at(it))) paintContest(g, it, u);
  }
  for (const l of labels) paintHeroMark(g, l);
}

/** Pooled token faces and fallback letters: objects are made once and reused each frame; extras are hidden until `destroy`. */
export class PieceLabelPool {
  private readonly texts: (Phaser.GameObjects.Text | undefined)[] = [];
  private readonly faces: (Phaser.GameObjects.Image | undefined)[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  /** Shows each label's portrait over its token; without the art, the letters and the thin element ring in `g` (call after `paintItems`). */
  sync(g: Graphics, labels: readonly PieceLabel[]): void {
    labels.forEach((l, i) => {
      const text = tokenText(l, (k) => this.scene.textures.exists(k));
      if (text === '' && l.portrait !== undefined) {
        this.showFace(i, l, l.portrait);
        this.texts[i]?.setVisible(false);
        return;
      }
      this.faces[i]?.setVisible(false);
      const t = (this.texts[i] ??= this.scene.add.text(0, 0, '', { fontFamily: HUD_FONT, fontSize: `${String(Math.round(l.size * 0.28))}px`, fontStyle: 'bold' }).setOrigin(0.5).setDepth(2));
      t.setText(text).setColor(l.color).setPosition(l.cx, l.cy).setVisible(true);
      g.lineStyle(2, l.ring, 1);
      g.strokeEllipse(l.cx, l.cy, l.size * 0.75, l.size * 0.75, 24);
    });
    for (let i = labels.length; i < Math.max(this.texts.length, this.faces.length); i++) {
      this.texts[i]?.setVisible(false);
      this.faces[i]?.setVisible(false);
    }
  }

  private showFace(i: number, l: PieceLabel, portrait: string): void {
    const size = Math.round(l.size * FACE);
    const key = faceTexture(this.scene.textures, portrait, l.side, l.ring, size) ?? portrait;
    const face = (this.faces[i] ??= this.scene.add.image(0, 0, key).setDepth(1));
    face.setTexture(key).setDisplaySize(size, size).setPosition(l.cx, l.cy).setVisible(true);
  }

  destroy(): void {
    for (const o of [...this.texts, ...this.faces]) o?.destroy();
    this.texts.length = 0;
    this.faces.length = 0;
  }
}

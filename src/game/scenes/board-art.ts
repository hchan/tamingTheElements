import type Phaser from 'phaser';
import { screenBoard } from '../app/board-layout';
import { SIDE_COLORS, tokenScale } from '../app/board-draw';
import { resolutionOf } from '../boot/viewport';
import { HUD_FONT } from '../hud/hud-ctx';
import { HUD_INK_CSS } from '../hud/hud-math';
import { token } from './board-paint';
import { FACE_KEY_PREFIX } from './board-face';
import { emberTexture } from './board-ember';

const PANEL = 0x0e0b09;
const EDGE = 0x8a7448;
/** The status panel's usual height and the caption's offset inside it, in 720-high px. */
const STATUS_H = 236;
const CAPTION_Y = 86;

/** The game's HUD lettering at `px` backing pixels. */
export function hudStyle(px: number): Phaser.Types.GameObjects.Text.TextStyle {
  return { fontFamily: HUD_FONT, fontSize: `${String(Math.round(px))}px`, color: '#e0d8c6', fontStyle: 'bold', stroke: HUD_INK_CSS, strokeThickness: Math.max(2, Math.round(px / 6)) };
}

/** Everything on the board screen that does not move: backdrop, floor art under the squares, the HUD panels and the side key. */
export class BoardArt {
  private readonly panels: Phaser.GameObjects.Graphics;
  /** Where the two panels go; the upper one follows the caption's height. */
  private box: { x: number; y: number; w: number; k: number; keyY: number; caption: Phaser.GameObjects.Text } | undefined;
  private statusHeight = 0;
  private objects: (Phaser.GameObjects.Image | Phaser.GameObjects.Text)[] = [];
  private size = '';
  /** Side of a square in px at the last build; 0 before the first. */
  private cell = 0;

  constructor(private readonly scene: Phaser.Scene) {
    this.panels = scene.add.graphics().setDepth(-1);
    // After every update, not only on a new size: the Board sets the end card's long line without laying out again.
    scene.events.on('postupdate', this.fit);
    (globalThis as unknown as Record<string, unknown>)['__tmpBoard'] = scene;
  }

  /** Builds for the view size and places the two status lines; does nothing until the size changes, so it can run every frame. */
  layout(width: number, height: number, held: Phaser.GameObjects.Text, caption: Phaser.GameObjects.Text): void {
    const size = `${String(width)}x${String(height)}`;
    if (size === this.size) return;
    this.size = size;
    this.clearObjects();
    this.backdrop(width, height);
    const board = screenBoard(width, height);
    if (this.cell !== 0 && board.cell !== this.cell) this.freeFaces();
    this.cell = board.cell;
    for (const band of board.bands) this.floor(band.band, band.rect, board.board.w);
    const k = resolutionOf(this.scene);
    const x = 14 * k;
    const w = Math.max(170 * k, Math.min(256 * k, board.board.x - 28 * k));
    const top = board.board.y;
    const keyY = top + board.board.h - 96 * k;
    this.box = { x, y: top, w, k, keyY, caption };
    this.statusHeight = 0;
    held.setFontSize(Math.round(20 * k)).setPosition(x + 14 * k, top + 14 * k).setWordWrapWidth(w - 28 * k);
    caption.setFontSize(Math.round(18 * k)).setPosition(x + 14 * k, top + CAPTION_Y * k).setWordWrapWidth(w - 28 * k);
    this.fit();
    for (const [side, name] of [[0, 'Player one'], [1, 'Player two']] as const) {
      this.objects.push(this.scene.add.text(x + 58 * k, keyY + (27 + 42 * side) * k, name, hudStyle(18 * k)).setOrigin(0, 0.5));
    }
  }

  /** Draws the panels again when the caption needs more or less room in the upper one. */
  private readonly fit = (): void => {
    if (this.box === undefined) return;
    const { x, y, w, k, keyY, caption } = this.box;
    const h = Math.max(STATUS_H * k, (CAPTION_Y + 14) * k + (caption.height || 0));
    if (h === this.statusHeight) return;
    this.statusHeight = h;
    this.panels.clear();
    this.panel(x, y, w, h, k);
    this.key(x, keyY, w, k);
  };

  /**
   * Token faces are composed at the square's size (`board-face.ts`), so the old size's ones go when it changes. The Board lays
   * the art out and then repaints the pieces in the same frame, so every token on screen has its new face before it is drawn.
   */
  private freeFaces(): void {
    for (const key of this.scene.textures.getTextureKeys()) if (key.startsWith(FACE_KEY_PREFIX)) this.scene.textures.remove(key);
  }

  private panel(x: number, y: number, w: number, h: number, k: number): void {
    this.panels.fillStyle(PANEL, 0.86);
    this.panels.fillRect(x, y, w, h);
    this.panels.lineStyle(Math.max(1, 2 * k), EDGE, 1);
    this.panels.strokeRect(x, y, w, h);
  }

  /** Which token shape is whose. */
  private key(x: number, y: number, w: number, k: number): void {
    this.panel(x, y, w, 96 * k, k);
    for (const side of [0, 1] as const) {
      const cy = y + (27 + 42 * side) * k;
      const d = 32 * k * tokenScale(side);
      this.panels.fillStyle(SIDE_COLORS[side], 1);
      token(this.panels, side, x + 32 * k, cy, d, 'fill');
      this.panels.lineStyle(Math.max(1, 2 * k), 0x0a0806, 1);
      token(this.panels, side, x + 32 * k, cy, d, 'stroke');
    }
  }

  private backdrop(width: number, height: number): void {
    if (!this.scene.textures.exists('bg:stars')) return;
    const img = this.scene.add.image(width / 2, height / 2, 'bg:stars').setDepth(-3).setTint(0x8a8078);
    this.objects.push(img.setScale(Math.max(width / img.width, height / img.height)));
  }

  /** One square of floor art per ring, cropped in proportion so the grain keeps one scale; inner rings cover outer ones. */
  private floor(band: string, rect: { x: number; y: number; w: number; h: number }, boardSide: number): void {
    const ember = band === 'fire' ? emberTexture(this.scene.textures) : undefined;
    if (ember !== undefined) {
      this.objects.push(this.scene.add.image(rect.x + rect.w / 2, rect.y + rect.h / 2, ember).setDisplaySize(rect.w, rect.h).setDepth(-2));
      return;
    }
    const key = `bg:${band}`;
    if (!this.scene.textures.exists(key)) return;
    const texture = this.scene.textures.get(key);
    // The Nexus is one square: the whole swirl reads better than a ninth of it.
    const share = band === 'void' ? 1 : rect.w / boardSide;
    const frame = `board:${String(Math.round(share * 1000))}`;
    if (!texture.has(frame)) {
      const source = texture.getSourceImage();
      const side = Math.floor(Math.min(source.width, source.height) * share);
      texture.add(frame, 0, Math.floor((source.width - side) / 2), Math.floor((source.height - side) / 2), side, side);
    }
    const img = this.scene.add.image(rect.x + rect.w / 2, rect.y + rect.h / 2, key, frame).setDisplaySize(rect.w, rect.h).setDepth(-2);
    if (band === 'void') img.setTint(0xb89ae0);
    this.objects.push(img);
  }

  private clearObjects(): void {
    for (const o of this.objects) o.destroy();
    this.objects = [];
  }

  destroy(): void {
    this.scene.events.off('postupdate', this.fit);
    this.box = undefined;
    this.clearObjects();
    this.panels.destroy();
    this.size = '';
  }
}

import type Phaser from 'phaser';
import { mute } from './grim-fx';
import { PATCH_COLORS } from './terrain-fx';
import { ICON } from './terrain-view-consts';

/** Grim grade for the patch art (owner: too cartoony): the same grey-pulled, darkened colour as the baked sprites. */
export const m = (c: number): number => mute(c, 0.5, 0.8);
export const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;
/** Words on patches and the badge: bone, not white, under a thin dark stroke. */
export const LABEL_FONT = 'Georgia, "Times New Roman", serif';
export const LABEL_COLOR = '#f2e8d2';
/** Chip plate opacity: over even a white floor the plate blends to about L 0.03, so the word keeps >= 4.5:1 on every stage. */
export const CHIP_PLATE_ALPHA = 0.96;

/** The small element icon of the badge in an ICON box centred on (x, y): a flame, a drop, a block, a swirl. */
export function icon(g: Phaser.GameObjects.Graphics, stage: number, x: number, y: number): void {
  const r = ICON / 2;
  const color = PATCH_COLORS[stage - 1] ?? 0xffffff;
  g.fillStyle(color, 1).lineStyle(3, color, 1);
  if (stage === 1) g.fillTriangle(x - r * 0.7, y + r, x + r * 0.7, y + r, x, y - r);
  else if (stage === 2) g.fillTriangle(x, y - r, x - r * 0.6, y + r * 0.2, x + r * 0.6, y + r * 0.2).fillCircle(x, y + r * 0.3, r * 0.6);
  else if (stage === 3) g.fillRect(x - r, y - r * 0.6, r * 2, r * 1.4).lineStyle(2, 0x000000, 1).strokeRect(x - r, y - r * 0.6, r * 2, r * 1.4);
  else {
    g.beginPath().moveTo(x, y);
    for (let a = 0; a <= 11; a += 0.5) g.lineTo(x + Math.cos(a) * (1 + a * 1.0), y + Math.sin(a) * (1 + a * 1.0));
    g.strokePath();
  }
}

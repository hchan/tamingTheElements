import { SERIF_FONT } from './fx-font';
import type Phaser from 'phaser';
import { publishAvoid } from './terrain-view-util';
import { resolutionOf } from '../boot/viewport';
import { drawChipPlate } from './terrain-plate';
import { LABEL_COLOR, icon, m } from './terrain-chip-icons';
import { ARENA_H, ARENA_W, BADGE_X, BADGE_Y, GLOW_RINGS, ICON } from './terrain-view-consts';
import { drawPad } from './terrain-pad';
import { drawRock } from './terrain-props';
import type { Ambient } from './terrain-ambient';
import { PATCH_COLORS, STAGE_ELEMENTS, VOID_BACKDROP_TINT } from './terrain-fx';

/** The Phaser objects of the terrain view, made on the first frame the Hud runs (move-only split of terrain-view.ts). */
export interface TerrainParts {
  bg: Phaser.GameObjects.Image | undefined; next: Phaser.GameObjects.Image | undefined;
  /** Their flipped copies under the arena's bottom edge (`mirrorBelow`). */
  bgBelow: Phaser.GameObjects.Image | undefined; nextBelow: Phaser.GameObjects.Image | undefined;
  glow: Phaser.GameObjects.Graphics; floor: Phaser.GameObjects.Graphics; fx: Phaser.GameObjects.Graphics;
  labels: Phaser.GameObjects.Text[]; chips: Phaser.GameObjects.Graphics[]; plate: Phaser.GameObjects.Graphics; badge: Phaser.GameObjects.Text; ambient: Ambient;
}

export const makeText = (scene: Phaser.Scene, px: number, stroke: number): Phaser.GameObjects.Text =>
  scene.add
    .text(0, 0, '', {
      fontFamily: SERIF_FONT, fontSize: `${String(px)}px`, fontStyle: 'bold', color: LABEL_COLOR, stroke: '#0a0806', strokeThickness: Math.max(2, stroke - 2),
      resolution: resolutionOf(scene),
    })
    .setVisible(false);

/** A backdrop image of `stage`'s element: made on first use, then re-textured (the Arena's own backdrop is under it). */
export const backdropImage = (arena: Phaser.Scene, voidFight: boolean, cur: Phaser.GameObjects.Image | undefined, stage: number, depth: number): Phaser.GameObjects.Image | undefined => {
  // The Void boss's fight keeps one arena of its own: the void swirl whatever element the stage swaps to (the patches still follow the sim).
  const key = `bg:${voidFight ? 'void' : (STAGE_ELEMENTS[stage - 1] ?? '')}`;
  if (!arena.textures.exists(key)) return cur;
  const img = cur ?? arena.add.image(0, 0, key).setOrigin(0, 0).setDisplaySize(ARENA_W, ARENA_H).setDepth(depth);
  if (img.texture.key !== key) img.setTexture(key).setDisplaySize(ARENA_W, ARENA_H);
  if (voidFight) img.setTint(VOID_BACKDROP_TINT);
  return img;
};

/**
 * A backdrop's flipped copy under the arena's bottom edge, at the backdrop's depth, alpha and visibility: a floor that is
 * fading (a stage swap) then has the same art behind it below y 720 as above, not the black of the empty canvas.
 */
export const mirrorBelow = (arena: Phaser.Scene, src: Phaser.GameObjects.Image | undefined, cur: Phaser.GameObjects.Image | undefined): Phaser.GameObjects.Image | undefined => {
  if (!src) return cur;
  const key = src.texture.key;
  const img = cur ?? arena.add.image(0, ARENA_H, key).setOrigin(0, 0).setFlipY(true).setDisplaySize(ARENA_W, ARENA_H);
  if (img.texture.key !== key) img.setTexture(key).setDisplaySize(ARENA_W, ARENA_H);
  if (key === 'bg:void') img.setTint(VOID_BACKDROP_TINT);
  return img.setDepth(src.depth).setAlpha(src.alpha).setVisible(src.visible);
};

/** The static art of the layout: glow rings, then each patch's fill, pattern and border. */
export const drawFloorArt = (p: TerrainParts, stage: number, count: number, rects: readonly number[], highContrast: boolean): void => {
  const color = highContrast ? (PATCH_COLORS[stage - 1] ?? 0xffffff) : m(PATCH_COLORS[stage - 1] ?? 0xffffff);
  const g = p.floor.clear();
  const glow = p.glow.clear();
  for (let i = 0; i < count; i++) {
    const x = rects[i * 4] ?? 0;
    const y = rects[i * 4 + 1] ?? 0;
    const w = rects[i * 4 + 2] ?? 0;
    const h = rects[i * 4 + 3] ?? 0;
    for (let k = GLOW_RINGS; k >= 1; k--) glow.fillStyle(color, stage === 3 ? 0.07 : stage === 1 ? 0.05 : 0.03).fillRoundedRect(x - k * 6, y - k * 6, w + k * 12, h + k * 12, 10 + k * 4);
    if (stage === 3) drawRock(g, x, y, w, h, i, highContrast);
    else drawPad(g, stage, x, y, w, h, i, highContrast);
  }
};

/** A small chip: an element-themed stone slab (terrain-plate.ts) with a rim in the stage's colour, so the word reads over any floor; `seed` is the chip index. */
export const paintChip = (chip: Phaser.GameObjects.Graphics | undefined, stage: number, w: number, h: number, rim: number, seed: number, highContrast: boolean, cx: number, cy: number): void => {
  if (!chip) return;
  drawChipPlate(chip, stage, w, h, rim, seed, highContrast);
  chip.setPosition(cx, cy);
};

/** Slot 0 of HUD_AVOID_KEY: the badge's plate (with the 1.15 heal pulse) for the anchored combo counter to stay clear of; empty when hidden. */
const avoidBox = { x: BADGE_X - 8, y: BADGE_Y - 4, w: 0, h: 0 };
/** The buff badge: a dark plate, the element's icon and the word. */
export const drawBadgeArt = (hud: Phaser.Scene, p: TerrainParts, stage: number, label: string, highContrast: boolean): void => {
  const g = p.plate.clear();
  if (label === '') {
    p.badge.setVisible(false);
    publishAvoid(hud, undefined);
    return;
  }
  p.badge.setText(label).setPosition(BADGE_X + ICON + 14, BADGE_Y).setVisible(true);
  const h = p.badge.height;
  const w = ICON + 8 + p.badge.width;
  g.fillStyle(0x000000, highContrast ? 0.85 : 0.6).fillRoundedRect(BADGE_X - 8, BADGE_Y - 4, w + 20, h + 8, 6);
  g.lineStyle(highContrast ? 3 : 2, PATCH_COLORS[stage - 1] ?? 0xffffff, 1).strokeRoundedRect(BADGE_X - 8, BADGE_Y - 4, w + 20, h + 8, 6);
  icon(g, stage, BADGE_X + ICON / 2, BADGE_Y + h / 2);
  avoidBox.w = w + 20 + 0.15 * p.badge.width;
  avoidBox.h = h + 8 + 0.15 * h;
  publishAvoid(hud, avoidBox);
};

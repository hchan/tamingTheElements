import type Phaser from 'phaser';
import type { RenderArcade, RenderCharacter } from '@core/index';
import { walkTime, type SheetFrame } from '../assets/sheet-frames';
import { isNativeWest } from '../assets/native-facing';
import { gradedHeroTexture } from '../fx/hero-grade';
import { backGaitOf, backingAway, facesToward, walkFrameBack, walkTimeFor } from './locomotion';
import { MAP_SPRITES, flipForDir, frameName, frameSetFor, framesOf } from './character-view';
import { POSE_MS, walkFrame } from './pose-math';
import { SLOTS, type PoseClock } from './pose-layer-types';
import type { PoseSlots } from './pose-slots';
import type { SheetBook } from './pose-sheets';
import { GUARD_ROW_MS, KIND_ACTION } from './pose-layer-consts';

/** What the frame pickers read from the pose layer: slot arrays, clock, sheet book and the round winner (written by the layer). */
export interface FrameCtx {
  readonly s: PoseSlots;
  readonly clk: PoseClock;
  readonly book: SheetBook;
  readonly scene: Phaser.Scene;
  victoryTeam: number;
  victoryAt: number;
}

/** Pick the texture, frame and flip: the sheet row when there is one, else the legacy walk-cycle art. */
export function showFrame(x: FrameCtx, img: Phaser.GameObjects.Image, c: RenderCharacter, i: number, face: number, sheet: SheetFrame | undefined, m: number, walking: boolean, b: number, gait: ReturnType<typeof backGaitOf>): void {
  const { s, book } = x;
  const sprite = MAP_SPRITES[c.sprite];
  if (sheet) {
    const shown = book.texture(c.sprite, sheet.texture);
    if (img.texture.key === shown) img.setFrame(sheet.frame);
    else img.setTexture(shown, sheet.frame);
    // N and S of a big-frame sheet are side views (baked from NE / SE): keep the last horizontal facing.
    const vertical = face === 2 || face === 6;
    const flip = vertical && sheet.box.w !== sheet.rect.w ? (s.hflip[i] === 1) !== isNativeWest(c.sprite) : sheet.flipX;
    if (!vertical) s.hflip[i] = flipForDir(face) ? 1 : 0;
    img.setFlipX(flip);
    s.lean[i] = 0;
  } else {
    if (sprite) {
      const set = frameSetFor(face);
      const count = framesOf(sprite, set).length;
      const name = frameName(set, m > 0.05 || walking ? (b > 0.5 && gait.reverse ? walkFrameBack(s.phase[i] ?? 0, count, gait.stridePx) : walkFrame(s.phase[i] ?? 0, count)) : 0);
      // Asked every frame: coming off a sheet, or high contrast (which drops the grade) changing mid-fight.
      const key = gradedHeroTexture(x.scene, `map:${c.sprite}`);
      if (img.texture.key === key) img.setFrame(name);
      else img.setTexture(key, name);
    }
    img.setFlipX(flipForDir(face));
    if (face !== 2 && face !== 6) s.hflip[i] = flipForDir(face) ? 1 : 0;
  }
}

/** The sheet frame to show: a running event pose, the victory, guard, walk (by distance walked) or idle row. */
export function sheetFrame(x: FrameCtx, c: RenderCharacter, i: number, face: number, walking: boolean): SheetFrame | undefined {
  const { s, clk, book } = x;
  const k = s.kind[i] ?? 0;
  const age = clk.animMs - (s.kindAt[i] ?? 0);
  const g = s.guard[i] ?? 0;
  if (k !== 0 && age < (POSE_MS[k] ?? 0)) return book.frame(c.sprite, KIND_ACTION[k] ?? 'idle', face, age);
  if (x.victoryTeam === c.team) return book.frame(c.sprite, 'victory', face, clk.animMs - x.victoryAt);
  if (g > 0.05) return book.frame(c.sprite, 'guard', face, g * GUARD_ROW_MS);
  if (walking) {
    const bk = (s.back[i] ?? 0) > 0.5;
    const baked = bk ? book.frame(c.sprite, 'walkBack', face, walkTime(s.phase[i] ?? 0, backGaitOf(c.sprite).stridePx)) : undefined;
    s.bakedBack[i] = baked ? 1 : 0;
    return baked ?? book.frame(c.sprite, 'walk', face, walkTimeFor(c.sprite, s.phase[i] ?? 0, bk));
  }
  return book.frame(c.sprite, 'idle', face, clk.animMs + i * 370);
}

/**
 * True while `c` is really stepping away from its foe (mirrors the sim's backwardWalkX from the actual step, so an inertia
 * turn shows the forward walk until the velocity reverses) and nothing else owns its body: no foe, stun, guard, root, a live
 * event pose, victory, or a facing that is not toward the foe (a held diagonal is the player's override).
 */
export function backingNow(x: FrameCtx, c: RenderCharacter, i: number, ar: RenderArcade, face: number): boolean {
  const { s, clk } = x;
  const foe = ar.active(1 - c.team);
  if (foe < 0 || foe === c.id) return false;
  const foeX = s.simX[foe & (SLOTS - 1)] ?? c.x;
  if (!backingAway(c.x, c.px, foeX) || !facesToward(face, c.px, foeX)) return false;
  if (ar.stunned(c.id) || ar.guarding(c.id) || ar.rooted(c.id) || x.victoryTeam === c.team) return false;
  const k = s.kind[i] ?? 0;
  if (k !== 0 && clk.animMs - (s.kindAt[i] ?? 0) < (POSE_MS[k] ?? 0)) return false;
  s.backSide[i] = foeX > c.px ? 1 : -1;
  return true;
}

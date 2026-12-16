import type Phaser from 'phaser';
import { crisp } from '../boot/viewport';
import { SERIF_FONT } from '../fx/fx-font';
import { HUD_LABEL } from './hud-depths';
import { HUD_INK_CSS } from './hud-math';

/** Mutable per-frame HUD state shared by reference between the `Hud` scene and its view helpers (which never import the scene). */
export interface HudFlags {
  /** High-contrast palette (accessibility pref). */
  highContrast: boolean;
  /** Reduced motion (accessibility pref): steady glows, no pulses. */
  reduceMotion: boolean;
  /** Show the floating damage numbers (device-local setting; default on). */
  showNumbers: boolean;
  /** Last frame's delta in ms. */
  frameMs: number;
  /** Frames drawn since the scene started. */
  frame: number;
  /** An Arcade match (slim HUD) rather than the Classic plates. */
  arcade: boolean;
}

/** Nominal 60 fps frame length in ms. */
export const NOMINAL_FRAME_MS = 1000 / 60;

export const newHudFlags = (): HudFlags => ({ highContrast: false, reduceMotion: false, showNumbers: true, frameMs: NOMINAL_FRAME_MS, frame: 0, arcade: false });

/** The same already-installed engraved serif the action bar, timer and banners use (no new font files). */
export const HUD_FONT = SERIF_FONT;

/** A pooled HUD text (depth 102, 3 px outline) of the given size. */
export function hudText(scene: Phaser.Scene, size: number): Phaser.GameObjects.Text {
  const style = { fontFamily: HUD_FONT, fontSize: `${String(size)}px`, color: '#e0d8c6', fontStyle: 'bold', stroke: HUD_INK_CSS, strokeThickness: 3 };
  return scene.add.text(0, 0, '', crisp(scene, style)).setDepth(HUD_LABEL);
}

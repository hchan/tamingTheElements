import type Phaser from 'phaser';
import type { HudCharacter } from './bars';
import { compactLabel, shortName } from './slim-hud';

/** The life line's size steps (of its boosted size) tried before the hero name is cut. */
export const LIFE_TEXT_SCALES: readonly number[] = [1, 0.85, 0.72, 0.62];
/** Smallest effective size (CSS px) the HUD life line and labels shrink to on a phone; the name is cut before the text goes smaller. */
export const MIN_PHONE_PX = 11;
/** Fewest hero-name letters the phone life line keeps (with the ellipsis) before it falls back to a bare number. */
export const MIN_LIFE_NAME = 5;

/**
 * Fits the life line `label` beside the SUPER text `m` (undefined when none yet): steps the size down, drops words, then cuts the name.
 * `k` is the display width over 1280 (CSS px per logical px). Returns whether the label clears the meter text.
 */
export function fitLifeLabel(
  label: Phaser.GameObjects.Text,
  m: Phaser.GameObjects.Text | undefined,
  team: number,
  name: string,
  c: HudCharacter,
  twoVTwo: boolean,
  k: number,
): boolean {
  const base = (label.getData('baseSize') as number | undefined) ?? parseFloat(String(label.style.fontSize));
  label.setData('baseSize', base);
  const clears = (t: Phaser.GameObjects.Text): boolean => (team === 0 ? label.x + label.width + 6 <= t.x - t.width : label.x - label.width - 6 >= t.x + t.width);
  // Phones: drop the word "Life" before shrinking (qa-r29: names read "FI..."), and never shrink below MIN_PHONE_PX effective CSS px.
  const steps = LIFE_TEXT_SCALES.filter((sc) => base * sc * k >= MIN_PHONE_PX || sc === 1);
  for (const sc of steps) {
    for (const terse of [false, true] as const) {
      label.setFontSize(Math.round(base * sc)).setText(compactLabel(name, c, false, terse));
      if (!m || clears(m)) return true;
    }
  }
  label.setFontSize(Math.round(base * (steps[steps.length - 1] ?? 1)));
  if (!m) return true;
  // QA r39: a bare number ("SINDAROSA 220") does not read as life. Keep "220/220" (current over max) and cut the name first, down to 5 letters ("SINDA...").
  if (twoVTwo) {
    label.setText(compactLabel(name, c, false, 'nomark'));
    if (clears(m)) return true;
    // QA r41: still "SIND..." on a 667 px phone: the whole name beats the last half CSS px of size, so try 10 CSS px before cutting letters.
    if (k > 0) {
      label.setFontSize(Math.ceil(10 / k));
      if (clears(m)) return true;
      label.setFontSize(Math.round(base * (steps[steps.length - 1] ?? 1)));
    }
  }
  for (let max = twoVTwo ? name.length - 1 : 0; max >= MIN_LIFE_NAME; max--) {
    label.setText(compactLabel(shortName(name, max), c, false, true));
    if (clears(m)) return true;
  }
  label.setText(compactLabel(name, c, false, 'bare'));
  if (clears(m)) return true;
  // QA r44: keep the element glyph on both sides: the whole name at 10 CSS px beats a cut name ("SINDARO...") or a dropped mark.
  if (k > 0) {
    label.setFontSize(Math.ceil(10 / k));
    if (clears(m)) return true;
    label.setFontSize(Math.round(base * (steps[steps.length - 1] ?? 1)));
  }
  for (let max = name.length - 1; max >= 3; max--) {
    label.setText(compactLabel(shortName(name, max), c, false, 'bare'));
    if (clears(m)) return true;
  }
  label.setText(compactLabel(name, c, true));
  return clears(m);
}

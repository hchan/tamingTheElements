import type Phaser from 'phaser';
import type { RenderActionBar, RenderArcade } from '@core/index';
import { abilityShortOfSprite } from './kit-names';
import { hudText } from './hud-ctx';
import { setTextColor } from './text-color';
import { ceilSecs } from './stun-secs';
import { slimBar } from './slim-hud';
import { localSideOf, localTwoOf } from '../platform/local-side';

/**
 * Opponent cooldown tray (ideas/done/wow-cooldown-trading.md): a small read-only line under the foe's name line naming each of
 * their ability boxes and Dash as ok or with whole seconds left, so a player can read and bait a burst window. Super is not repeated
 * here (the meter above shows it). View only: it reads the render view's existing action bar and Arcade read-outs, never sim state.
 */

interface FoeChip {
  readonly name: string;
  /** Game ticks until usable (0: ready now). */
  readonly left: number;
}

/** Game ticks per second (50 Hz), derived from the tick length. */
/** Where the tray sits (HUD px): aligned to the outer end of the foe's bar, a 6-7 px gap under the name line. */
const FOE_TRAY_Y = 60;
/** Least gap (HUD px) between the foe's health words and the tray: the words grow in a small window and push it down. */
const FOE_UNDER_GAP = 1;
const FOE_FONT_PX = 10;
/** Whole-tray opacity. The label gets no dimming of its own: its pale lavender keeps 4.5:1 over the top scrim on any sky (foe-tray.test.ts). */
export const FOE_TRAY_ALPHA = 0.7;
export const FOE_LABEL_COLOR = '#e8e0f8';
export const FOE_OK_COLOR = '#9fb89a';
export const FOE_COOLING_COLOR = '#e0a050';
const FOE_GAP_PX = 8;

/** The foe's chips: their ability boxes (primary, secondary) and Dash. Dash comes from their active hero's `dashIn` (0: ready; none with no active hero). */
export function foeChips(bar: RenderActionBar | undefined, ar: Pick<RenderArcade, 'active' | 'dashIn'>, team = 1): FoeChip[] {
  if (!bar) return [];
  const id = ar.active(team);
  const out: FoeChip[] = [];
  for (const a of bar.abilities) {
    const name = abilityShortOfSprite(a.sprite);
    if (name !== undefined) out.push({ name, left: Math.max(0, a.readyTick - bar.tick) });
  }
  out.push({ name: 'Dash', left: id < 0 ? 0 : Math.max(0, ar.dashIn(id)) });
  return out;
}

/** One chip in words, never colour alone: the name and "ok" when ready, else the name and whole seconds left. */
export function foeChipText(c: FoeChip): string {
  return c.left > 0 ? `${c.name} ${String(ceilSecs(c.left))}s` : `${c.name} ok`;
}

interface FoeSegment {
  readonly text: string;
  readonly color: string;
  readonly alpha: number;
}

/** The tray left to right: the label (FOE; P2 with two players at one screen, where nobody is the foe), then each chip in green (ok) or amber (cooling); high contrast makes all white. [] with no chips, so the tray hides. */
export function foeSegments(chips: readonly FoeChip[], highContrast = false, localTwo = false): FoeSegment[] {
  if (chips.length === 0) return [];
  const w = (c: string): string => (highContrast ? '#ffffff' : c);
  return [
    { text: localTwo ? 'P2' : 'FOE', color: w(FOE_LABEL_COLOR), alpha: FOE_TRAY_ALPHA },
    ...chips.map((c) => ({ text: foeChipText(c), color: w(c.left > 0 ? FOE_COOLING_COLOR : FOE_OK_COLOR), alpha: FOE_TRAY_ALPHA })),
  ];
}

/**
 * The tray's text objects, one per segment (the colours differ), under the foe's bar: right to left from the right bar's end,
 * or (an online guest, local side 1, whose foe is on the left) left to right from the left bar's start.
 */
export class FoeTray {
  private readonly texts: Phaser.GameObjects.Text[] = [];
  constructor(private readonly scene: Phaser.Scene) {}

  /** `words`: each side's health words beside its bar; the tray keeps under the foe's. */
  draw(chips: readonly FoeChip[], highContrast: boolean, words: readonly (Phaser.GameObjects.Text | undefined)[] = []): void {
    const segs = foeSegments(chips, highContrast, localTwoOf(this.scene));
    const onLeft = localSideOf(this.scene) === 1;
    const above = words[onLeft ? 0 : 1];
    const under = above ? above.y + above.height + FOE_UNDER_GAP : 0;
    while (this.texts.length < segs.length) this.texts.push(hudText(this.scene, FOE_FONT_PX));
    let x = onLeft ? slimBar(0).minX : slimBar(1).maxX;
    for (let n = 0; n < segs.length; n++) {
      const i = onLeft ? n : segs.length - 1 - n;
      const t = this.texts[i];
      const s = segs[i];
      if (!t || !s) continue;
      if (t.text !== s.text) t.setText(s.text);
      setTextColor(t, s.color).setOrigin(onLeft ? 0 : 1, 0.5).setAlpha(s.alpha).setVisible(true).setPosition(x, Math.max(FOE_TRAY_Y, under + t.height / 2));
      x += (onLeft ? 1 : -1) * (t.width + FOE_GAP_PX);
    }
    for (let i = segs.length; i < this.texts.length; i++) this.texts[i]?.setVisible(false);
  }
}

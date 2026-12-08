import type Phaser from 'phaser';
import { TICK_MS } from '@core/index';
import type { RenderActionBar, RenderArcade } from '@core/index';
import { abilityShortOfSprite } from './kit-names';
import { hudText } from './hud-ctx';
import { slimBar } from './slim-hud';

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
const TPS = 1000 / TICK_MS;
/** Where the tray sits (HUD px): right-aligned to the foe's bar end, a 6-7 px gap under the name line. */
const FOE_TRAY_Y = 60;
const FOE_FONT_PX = 10;
/** Whole-tray opacity, and the FOE label's own opacity on top of it. */
export const FOE_TRAY_ALPHA = 0.7;
export const FOE_LABEL_ALPHA = 0.5;
export const FOE_LABEL_COLOR = '#9a8fb0';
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
  return c.left > 0 ? `${c.name} ${String(Math.ceil(c.left / TPS))}s` : `${c.name} ok`;
}

interface FoeSegment {
  readonly text: string;
  readonly color: string;
  readonly alpha: number;
}

/** The tray left to right: the dim FOE label, then each chip in green (ok) or amber (cooling); high contrast makes all white. [] with no chips, so the tray hides. */
export function foeSegments(chips: readonly FoeChip[], highContrast = false): FoeSegment[] {
  if (chips.length === 0) return [];
  const w = (c: string): string => (highContrast ? '#ffffff' : c);
  return [
    { text: 'FOE', color: w(FOE_LABEL_COLOR), alpha: FOE_TRAY_ALPHA * (highContrast ? 1 : FOE_LABEL_ALPHA) },
    ...chips.map((c) => ({ text: foeChipText(c), color: w(c.left > 0 ? FOE_COOLING_COLOR : FOE_OK_COLOR), alpha: FOE_TRAY_ALPHA })),
  ];
}

/** The tray's text objects, one per segment (the colours differ), laid right to left from the foe bar's end. */
export class FoeTray {
  private readonly texts: Phaser.GameObjects.Text[] = [];
  constructor(private readonly scene: Phaser.Scene) {}

  draw(chips: readonly FoeChip[], highContrast: boolean): void {
    const segs = foeSegments(chips, highContrast);
    while (this.texts.length < segs.length) this.texts.push(hudText(this.scene, FOE_FONT_PX).setOrigin(1, 0.5));
    let x = slimBar(1).maxX;
    for (let i = segs.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      const s = segs[i];
      if (!t || !s) continue;
      if (t.text !== s.text) t.setText(s.text);
      t.setColor(s.color).setAlpha(s.alpha).setVisible(true).setPosition(x, FOE_TRAY_Y);
      x -= t.width + FOE_GAP_PX;
    }
    for (let i = segs.length; i < this.texts.length; i++) this.texts[i]?.setVisible(false);
  }
}

import type Phaser from 'phaser';
import type { RenderActionBar, RenderArcade } from '@core/index';
import { METER_BARS } from '@core/index';
import { meterBarsOf, meterLabel } from './arcade-hud';
import { abilityShortOfSprite } from './kit-names';
import { hudText } from './hud-ctx';
import { slimBar } from './slim-hud';

/**
 * Opponent cooldown tray (ideas/brainstorm/wow-cooldown-trading.md): a small read-only line under the foe's hyper meter naming
 * each of their ability boxes, Dash and Super as ready or with whole seconds left, so a player can read and bait a burst window.
 * View only: it reads the render view's existing action bar and Arcade read-outs, never sim state.
 */

export interface FoeChip {
  readonly name: string;
  /** Game ticks until usable (0: ready now). */
  readonly left: number;
}

/** Game ticks per second (50 Hz). */
const TPS = 50;
/** Where the tray sits (HUD px): right-aligned to the foe's bar end, under the meter row. */
export const FOE_TRAY_Y = 56;

/** The foe's chips: their ability boxes (primary, secondary) and Dash. `dashIn` is `RenderArcade.dashIn` of their active hero (0: ready). */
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

/** Super in words: ready on a full meter, else the same count or percent the meter label shows. */
export function foeSuperText(meter: number): string {
  return meterBarsOf(meter) >= METER_BARS ? 'Super ok' : `Super ${meterLabel(meter)}`;
}

/** The whole line ('' with no chips, so the tray hides). */
export function foeLine(chips: readonly FoeChip[], meter: number): string {
  return chips.length === 0 ? '' : `FOE  ${chips.map(foeChipText).join('  ')}  ${foeSuperText(meter)}`;
}

/** The tray's one text object (created on first use). */
export class FoeTray {
  private text: Phaser.GameObjects.Text | undefined;
  constructor(private readonly scene: Phaser.Scene) {}

  draw(line: string, highContrast: boolean): void {
    if (line === '' && !this.text) return;
    const t = (this.text ??= hudText(this.scene, 12).setOrigin(1, 0.5).setPosition(slimBar(1).maxX, FOE_TRAY_Y));
    if (t.text !== line) t.setText(line);
    t.setVisible(line !== '').setColor(highContrast ? '#ffffff' : '#e0d8c6');
  }
}

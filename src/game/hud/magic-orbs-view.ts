import type Phaser from 'phaser';
import { hudText } from './hud-ctx';
import { setTextColor } from './text-color';
import { slimBar } from './slim-hud';
import { chipHiddenByCut } from './combo-cut';
import { CHIP_RECTS_KEY, type HudRect } from './arcade-hud';
import { MAGIC_ORB_COUNT, MAGIC_PER_ORB, magicSeen } from './magic-orbs';
import { ORB_RECTS_KEY } from './orb-clear';

/**
 * Magic orbs in the Hud scene (docs/design/archon-magic.md, M6b): three orbs per team under the bar, read only from
 * `RenderArcade.magic`, drawn from the pure model in magic-orbs.ts. A filled orb is solid, the next one fills as a pie, the rest are
 * outlines, and a count word ("2 orbs") says the same in text (never colour alone). One Graphics and two Texts, made once and reused.
 * With the flag off both pools stay 0 for the whole match, so nothing is created or drawn. The scene's own teardown calls `destroy`.
 */

export const ORB_RADIUS = 7;
export const ORB_GAP = 20;
/** The orb row's resting y: below two rows of 16 px chips from CHIP_Y. A taller chip block (a wrapped health label) pushes it down, see `orbY`. */
export const ORB_Y = 134;
const ORB_FONT_PX = 16;
const ORB_DEPTH = 99;
const TEXT_GAP = 12;
const FULL = 0xe6c86a;
const EDGE = 0x1a1410;
const EMPTY = 0x2c2620;
/** The filling orb's pie starts at twelve o'clock and runs clockwise. */
const PIE_FROM = -Math.PI / 2;

/** Centre x of orb `i` (0 nearest the bar's outer end) for `team`: team 0 grows right from its bar start, team 1 grows left from its bar end. */
export function orbX(team: number, i: number): number {
  return team === 0 ? slimBar(0).minX + ORB_RADIUS + i * ORB_GAP : slimBar(1).maxX - ORB_RADIUS - i * ORB_GAP;
}

/** The count word beside the orbs. */
export function orbsWord(orbs: number): string {
  return `${String(orbs)} ${orbs === 1 ? 'orb' : 'orbs'}`;
}

const TEXT_W = 64;
const ORB_H = 20;
const CHIP_CLEAR = 4;

/** Orb centre y: ORB_Y, or lower when the team's live chip block (the published chip rects) ends below the orb box's top edge. */
export function orbY(chips?: readonly Pick<HudRect, 'y' | 'h'>[]): number {
  let bottom = Number.NEGATIVE_INFINITY;
  for (const c of chips ?? []) bottom = Math.max(bottom, c.y + c.h);
  return Math.max(ORB_Y, Math.ceil(bottom + CHIP_CLEAR + ORB_H / 2));
}

/** The box the orbs and their word fill for `team` (x, y, w, h in Hud px). */
export function orbRect(team: number, chips?: readonly Pick<HudRect, 'y' | 'h'>[]): { x: number; y: number; w: number; h: number } {
  const w = MAGIC_ORB_COUNT * ORB_GAP + TEXT_W;
  return { x: team === 0 ? slimBar(0).minX : slimBar(1).maxX - w, y: orbY(chips) - ORB_H / 2, w, h: ORB_H };
}

export class MagicOrbsView {
  private gfx: Phaser.GameObjects.Graphics | undefined;
  private readonly texts: (Phaser.GameObjects.Text | undefined)[] = [];
  private seen = false;
  /** The drawn orb rows, published for the damage numbers (orb-clear.ts). */
  private readonly rows: HudRect[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  /** Draw both teams' orbs from the view's magic pools; `undefined` (Classic) or a match that never had magic draws nothing. */
  draw(magic: readonly [number, number] | undefined, highContrast: boolean): void {
    if (magic === undefined || !(this.seen = magicSeen(this.seen, magic))) return;
    const g = (this.gfx ??= this.scene.add.graphics().setDepth(ORB_DEPTH));
    g.clear();
    for (let team = 0; team < 2; team++) {
      const v = magic[team] ?? 0;
      const chips = (this.scene.registry.get(CHIP_RECTS_KEY) as HudRect[][] | undefined)?.[team];
      const oy = orbY(chips);
      this.rows[team] = orbRect(team, chips);
      const banded = chipHiddenByCut(this.scene.registry, oy - ORB_H / 2, ORB_H); // the super cut-in band has these rows
      const whole = Math.min(MAGIC_ORB_COUNT, Math.floor(Math.max(0, v) / MAGIC_PER_ORB));
      const partial = whole >= MAGIC_ORB_COUNT ? 0 : Math.max(0, v) / MAGIC_PER_ORB - whole;
      for (let i = 0; i < MAGIC_ORB_COUNT && !banded; i++) {
        const x = orbX(team, i);
        g.fillStyle(EMPTY, 1).fillCircle(x, oy, ORB_RADIUS);
        if (i < whole) g.fillStyle(FULL, 1).fillCircle(x, oy, ORB_RADIUS);
        else if (i === whole && partial > 0) g.fillStyle(FULL, 1).slice(x, oy, ORB_RADIUS, PIE_FROM, PIE_FROM + partial * 2 * Math.PI, false).fillPath();
        g.lineStyle(highContrast ? 2 : 1, highContrast ? 0xffffff : EDGE, 1).strokeCircle(x, oy, ORB_RADIUS);
      }
      let t = this.texts[team];
      if (!t) {
        t = hudText(this.scene, ORB_FONT_PX).setOrigin(team === 0 ? 0 : 1, 0.5);
        this.texts[team] = t;
        this.scene.registry.set(ORB_RECTS_KEY, this.rows);
      }
      const word = orbsWord(whole);
      if (t.text !== word) t.setText(word);
      setTextColor(t, highContrast ? '#ffffff' : '#e6c86a').setVisible(!banded).setPosition(orbX(team, MAGIC_ORB_COUNT - 1) + (team === 0 ? 1 : -1) * (ORB_RADIUS + TEXT_GAP), oy);
    }
  }

  destroy(): void {
    if (this.rows.length > 0) this.scene.registry.remove(ORB_RECTS_KEY);
    this.rows.length = 0;
    this.gfx?.destroy();
    this.gfx = undefined;
    for (const t of this.texts) t?.destroy();
    this.texts.length = 0;
    this.seen = false;
  }
}

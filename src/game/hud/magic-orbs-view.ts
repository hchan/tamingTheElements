import type Phaser from 'phaser';
import { hudText } from './hud-ctx';
import { slimBar } from './slim-hud';
import { MAGIC_ORB_COUNT, magicOrbs, magicSeen } from './magic-orbs';

/**
 * Magic orbs in the Hud scene (docs/design/archon-magic.md, M6b): three orbs per team under the bar, read only from
 * `RenderArcade.magic`, drawn from the pure model in magic-orbs.ts. A filled orb is solid, the next one fills as a pie, the rest are
 * outlines, and a count word ("2 orbs") says the same in text (never colour alone). One Graphics and two Texts, made once and reused.
 * With the flag off both pools stay 0 for the whole match, so nothing is created or drawn. The scene's own teardown calls `destroy`.
 */

export const ORB_RADIUS = 7;
export const ORB_GAP = 20;
export const ORB_Y = 96;
const ORB_FONT_PX = 10;
const ORB_DEPTH = 99;
const TEXT_GAP = 12;
const FULL = 0xe6c86a;
const EDGE = 0x1a1410;
const EMPTY = 0x2c2620;

/** Centre x of orb `i` (0 nearest the bar's outer end) for `team`: team 0 grows right from its bar start, team 1 grows left from its bar end. */
export function orbX(team: number, i: number): number {
  return team === 0 ? slimBar(0).minX + ORB_RADIUS + i * ORB_GAP : slimBar(1).maxX - ORB_RADIUS - i * ORB_GAP;
}

/** The count word beside the orbs. */
export function orbsWord(orbs: number): string {
  return `${String(orbs)} ${orbs === 1 ? 'orb' : 'orbs'}`;
}

export class MagicOrbsView {
  private gfx: Phaser.GameObjects.Graphics | undefined;
  private readonly texts: (Phaser.GameObjects.Text | undefined)[] = [];
  private seen = false;

  constructor(private readonly scene: Phaser.Scene) {}

  /** Draw both teams' orbs from the view's magic pools; `undefined` (Classic) or a match that never had magic draws nothing. */
  draw(magic: readonly [number, number] | undefined, highContrast: boolean): void {
    if (magic === undefined || !(this.seen = magicSeen(this.seen, magic))) return;
    const g = (this.gfx ??= this.scene.add.graphics().setDepth(ORB_DEPTH));
    g.clear();
    for (const team of [0, 1]) {
      const m = magicOrbs(magic[team] ?? 0);
      for (let i = 0; i < MAGIC_ORB_COUNT; i++) {
        const x = orbX(team, i);
        g.fillStyle(EMPTY, 1).fillCircle(x, ORB_Y, ORB_RADIUS);
        if (i < m.orbs) g.fillStyle(FULL, 1).fillCircle(x, ORB_Y, ORB_RADIUS);
        else if (i === m.orbs && m.partial > 0) g.fillStyle(FULL, 1).fillCircle(x, ORB_Y, Math.max(1, ORB_RADIUS * m.partial));
        g.lineStyle(highContrast ? 2 : 1, highContrast ? 0xffffff : EDGE, 1).strokeCircle(x, ORB_Y, ORB_RADIUS);
      }
      let t = this.texts[team];
      if (!t) {
        t = hudText(this.scene, ORB_FONT_PX).setOrigin(team === 0 ? 0 : 1, 0.5);
        this.texts[team] = t;
      }
      const word = orbsWord(m.orbs);
      if (t.text !== word) t.setText(word);
      t.setColor(highContrast ? '#ffffff' : '#e6c86a').setVisible(true).setPosition(orbX(team, MAGIC_ORB_COUNT - 1) + (team === 0 ? 1 : -1) * (ORB_RADIUS + TEXT_GAP), ORB_Y);
    }
  }

  destroy(): void {
    this.gfx?.destroy();
    this.gfx = undefined;
    for (const t of this.texts) t?.destroy();
    this.texts.length = 0;
    this.seen = false;
  }
}

import type Phaser from 'phaser';
import { followFontPx, phoneBoost, resolutionOf } from '../boot/viewport';
import { BANNER_BAND_COLOR, BANNER_BONE, type BandStrip } from './round-cards';
import { HUD_FONT } from './hud-ctx';
import { HUD_INK_CSS } from './hud-math';
import { LOW_TIMER_COLOR, PIP_R, PIP_Y, TIMER_COLOR, TIMER_PX, TIMER_X, TIMER_Y, pipPairCentre, pips } from './round-announcer';

/** Game objects of the round HUD and how they are built and painted (split from round-view.ts; no per-frame logic here). */

/** Over the HUD (100-102) and its damage numbers. */
export const DEPTH = 110;
/** Above the centre pad's label (y 330 to 345) and below the weather called line (y 268). */
export const BANNER_Y = 304;
export const MAIN_PX = 52;
const SUB_PX = 28;
export const SUB_GAP = 48;
/** Name cards: big engraved names at each screen edge, above the fighters. */
const CARD_PX = 54;
export const CARD_Y = 200;
const WON_COLOR = 0xb8964a;
/** The word under each side's round pips, so they are not read as super charge. */
const PIP_LABEL_PX = 13;

/** Least gap (logical px) the two WINS captions keep between them (30 is about 13 screen px at 568x320, QA r79); wider captions (phones) hug the timer side so they never run together. */
export const PIP_LABEL_GAP = 30;

export type RoundParts = {
  main: Phaser.GameObjects.Text; sub: Phaser.GameObjects.Text; timer: Phaser.GameObjects.Text; cue: Phaser.GameObjects.Text; pips: Phaser.GameObjects.Graphics; pipLabels: Phaser.GameObjects.Text[];
  halo: Phaser.GameObjects.Graphics; cardBands: [Phaser.GameObjects.Graphics, Phaser.GameObjects.Graphics]; band: Phaser.GameObjects.Graphics; cards: [Phaser.GameObjects.Text, Phaser.GameObjects.Text];
};

/** The WINS caption goes under its pair of pips; when two centred captions would be closer than PIP_LABEL_GAP, each one's inner edge sits PIP_LABEL_GAP / 2 off the timer's centre line instead. */
export function placePipLabel(t: Phaser.GameObjects.Text, team: 0 | 1): Phaser.GameObjects.Text {
  const y = PIP_Y + PIP_R + 3;
  const centre = pipPairCentre(team);
  if (2 * Math.abs(centre - TIMER_X) - t.width >= PIP_LABEL_GAP) return t.setOrigin(0.5, 0).setPosition(centre, y);
  return t.setOrigin(team === 0 ? 1 : 0, 0).setPosition(TIMER_X + (team === 0 ? -PIP_LABEL_GAP / 2 : PIP_LABEL_GAP / 2), y);
}

/** The words: bone serif under a thick dark stroke, bold (QA r98: the banner was faint at phone sizes; the timer keeps its own stroke). */
function makeText(hud: Phaser.Scene, size: number, y: number, stroke: number, grim = false, x = TIMER_X): Phaser.GameObjects.Text {
  return hud.add
    .text(x, y, '', {
      fontFamily: HUD_FONT, fontSize: `${String(size)}px`, fontStyle: 'bold', color: grim ? BANNER_BONE : TIMER_COLOR, stroke: HUD_INK_CSS, strokeThickness: stroke,
      resolution: resolutionOf(hud),
    })
    .setDepth(DEPTH);
}

/** Sizes and places the WINS captions for the window as it is now; call at creation and each frame (resize, full screen). */
export function sizePipLabels(hud: Phaser.Scene, labels: readonly Phaser.GameObjects.Text[]): void {
  const px = Math.round(PIP_LABEL_PX * phoneBoost(hud, 1.7, 1100));
  labels.forEach((t, team) => { if (followFontPx(t, px)) placePipLabel(t, team === 0 ? 0 : 1); });
}

/** Creates every round HUD game object in the hud scene. */
export function buildParts(hud: Phaser.Scene): RoundParts {
  const text = (size: number, y: number, stroke: number, grim = false, x = TIMER_X): Phaser.GameObjects.Text => makeText(hud, size, y, stroke, grim, x);
  const parts: RoundParts = {
    main: text(MAIN_PX, BANNER_Y, 10, true).setOrigin(0.5),
    sub: text(SUB_PX, BANNER_Y + SUB_GAP, 6, true).setOrigin(0.5, 0),
    timer: text(TIMER_PX, TIMER_Y, 5).setOrigin(0.5, 0).setAlign('center'),
    // Centred on the WINS captions' row, which it takes over while it shows: beside the timer it lay on the left life bar.
    cue: text(16, PIP_Y + PIP_R + 3, 3).setOrigin(0.5, 0).setColor(LOW_TIMER_COLOR).setVisible(false),
    pips: hud.add.graphics().setDepth(DEPTH),
    // One WINS caption centred under each side's pair, so a count is never read as super charge.
    pipLabels: ([0, 1] as const).map(() => text(PIP_LABEL_PX, PIP_Y + PIP_R + 3, 3, true).setText('WINS')),
    halo: hud.add.graphics().setDepth(DEPTH - 1).setBlendMode('ADD').setVisible(false),
    band: hud.add.graphics().setDepth(DEPTH - 2).setVisible(false),
    cardBands: [hud.add.graphics().setDepth(DEPTH - 2).setVisible(false), hud.add.graphics().setDepth(DEPTH - 2).setVisible(false)],
    cards: [
      text(CARD_PX, CARD_Y, 12, true).setOrigin(0, 0.5).setVisible(false),
      text(CARD_PX, CARD_Y, 12, true).setOrigin(1, 0.5).setVisible(false),
    ],
  };
  sizePipLabels(hud, parts.pipLabels);
  return parts;
}

/** Paints the first `n` feathered strips onto a cleared band graphic. */
export function fillStrips(g: Phaser.GameObjects.Graphics, strips: readonly BandStrip[], n: number): void {
  for (let i = 0; i < n; i++) {
    const r = strips[i];
    if (r) g.fillStyle(BANNER_BAND_COLOR, r.a).fillRect(r.x, r.y, r.w, r.h);
  }
}

/** Filled pips are won rounds, hollow ones are still to win: a shape cue, not only colour. */
export function drawPips(g: Phaser.GameObjects.Graphics, won: readonly [number, number], highContrast: boolean): void {
  g.clear();
  for (const p of pips(won)) {
    g.fillStyle(p.won ? (highContrast ? 0xffffff : WON_COLOR) : 0x000000, p.won ? 1 : 0.5);
    g.fillCircle(p.x, PIP_Y, PIP_R);
    g.lineStyle(4, 0x000000, 1).strokeCircle(p.x, PIP_Y, PIP_R);
    g.lineStyle(highContrast ? 3 : 2, highContrast ? 0xffffff : 0xcfc6b0, 1).strokeCircle(p.x, PIP_Y, PIP_R - 1);
    // A won pip carries a dark check as well as its fill, so it never reads on colour alone.
    if (p.won) g.lineStyle(3, 0x000000, 1).lineBetween(p.x - 6, PIP_Y, p.x - 2, PIP_Y + 5).lineBetween(p.x - 2, PIP_Y + 5, p.x + 6, PIP_Y - 5);
  }
}
